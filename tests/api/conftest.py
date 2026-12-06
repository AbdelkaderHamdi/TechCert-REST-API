import json
import os
import re
import shutil
import socket
import sqlite3
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Optional

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
WAR_PATH = REPO_ROOT / "target" / "techcert-api.war"
TOMCAT_HOME = Path(os.environ.get("TOMCAT_HOME", r"C:\apache-tomcat-10.1.62"))
JAVA_HOME = os.environ.get(
    "JAVA_HOME", r"C:\Program Files\Eclipse Adoptium\jdk-17.0.21.10002-hotspot"
)
TEST_ADMIN_KEY = "test-admin-key-isolated"


@dataclass
class ApiResponse:
    status: int
    body: Any
    raw_text: str
    content_type: str


class ApiClient:
    def __init__(self, base_url: str, db_path: Optional[Path] = None, admin_key: str = TEST_ADMIN_KEY):
        self.base_url = base_url.rstrip("/")
        self.db_path = db_path
        self.admin_key = admin_key

    def request(
        self,
        method: str,
        path: str,
        json_body: Any = None,
        raw_body: Optional[str] = None,
        headers: Optional[dict[str, str]] = None,
    ) -> ApiResponse:
        url = f"{self.base_url}{path}"
        hdrs = dict(headers or {})
        data: Optional[bytes] = None
        if raw_body is not None:
            data = raw_body.encode("utf-8")
            hdrs.setdefault("Content-Type", "application/json")
        elif json_body is not None:
            data = json.dumps(json_body).encode("utf-8")
            hdrs.setdefault("Content-Type", "application/json")

        req = urllib.request.Request(url, data=data, headers=hdrs, method=method)
        try:
            with urllib.request.urlopen(req, timeout=10) as resp:
                raw = resp.read().decode("utf-8", errors="replace")
                ctype = resp.headers.get("Content-Type", "")
                return ApiResponse(resp.status, _try_json(raw), raw, ctype)
        except urllib.error.HTTPError as e:
            raw = e.read().decode("utf-8", errors="replace")
            ctype = e.headers.get("Content-Type", "") if e.headers else ""
            return ApiResponse(e.code, _try_json(raw), raw, ctype)

    def get(self, path: str, headers: Optional[dict[str, str]] = None) -> ApiResponse:
        return self.request("GET", path, headers=headers)

    def post(
        self,
        path: str,
        json_body: Any = None,
        raw_body: Optional[str] = None,
        headers: Optional[dict[str, str]] = None,
    ) -> ApiResponse:
        return self.request("POST", path, json_body=json_body, raw_body=raw_body, headers=headers)

    def put(
        self,
        path: str,
        json_body: Any = None,
        raw_body: Optional[str] = None,
        headers: Optional[dict[str, str]] = None,
    ) -> ApiResponse:
        return self.request("PUT", path, json_body=json_body, raw_body=raw_body, headers=headers)

    def delete(self, path: str, headers: Optional[dict[str, str]] = None) -> ApiResponse:
        return self.request("DELETE", path, headers=headers)

    def create_candidate(self, full_name: str) -> int:
        """Inserts an isolated test candidate into the temporary test SQLite DB."""
        if not self.db_path or not self.db_path.exists():
            raise RuntimeError("Isolated test DB path is not available")
        with sqlite3.connect(self.db_path) as conn:
            cur = conn.execute("INSERT INTO candidates (full_name) VALUES (?)", (full_name,))
            conn.commit()
            return int(cur.lastrowid)


def _try_json(raw: str) -> Any:
    try:
        return json.loads(raw)
    except Exception:
        return raw


def _free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def _start_isolated_tomcat(
    test_attempt_seconds: Optional[int] = None,
) -> tuple[ApiClient, subprocess.Popen, Path]:
    if not WAR_PATH.exists():
        raise FileNotFoundError(f"WAR not found: {WAR_PATH}")
    if not (TOMCAT_HOME / "bin" / "catalina.bat").exists():
        raise FileNotFoundError(f"Tomcat not found at {TOMCAT_HOME}")

    tmp_dir = Path(tempfile.mkdtemp(prefix="techcert-tomcat-"))
    base_dir = tmp_dir / "base"
    shutil.copytree(TOMCAT_HOME / "conf", base_dir / "conf")
    (base_dir / "webapps").mkdir(parents=True, exist_ok=True)
    (base_dir / "logs").mkdir(exist_ok=True)
    (base_dir / "temp").mkdir(exist_ok=True)
    (base_dir / "work").mkdir(exist_ok=True)

    port = _free_port()
    server_xml = base_dir / "conf" / "server.xml"
    xml = server_xml.read_text(encoding="utf-8")
    xml = re.sub(r'<Server\s+port="8005"', '<Server port="-1"', xml)
    xml = re.sub(r'<Connector\s+port="8080"', f'<Connector port="{port}"', xml)
    server_xml.write_text(xml, encoding="utf-8")

    shutil.copy2(WAR_PATH, base_dir / "webapps" / "techcert-api.war")

    db_path = tmp_dir / "techcert-test.db"
    env = os.environ.copy()
    env["CATALINA_HOME"] = str(TOMCAT_HOME)
    env["CATALINA_BASE"] = str(base_dir)
    env["JAVA_HOME"] = JAVA_HOME
    env["TECHCERT_DB_PATH"] = str(db_path)
    env["TECHCERT_ADMIN_API_KEY"] = TEST_ADMIN_KEY
    if test_attempt_seconds is not None:
        env["TECHCERT_TEST_ATTEMPT_SECONDS"] = str(test_attempt_seconds)
    else:
        env.pop("TECHCERT_TEST_ATTEMPT_SECONDS", None)

    log_file = open(tmp_dir / "catalina.out", "w", encoding="utf-8")
    proc = subprocess.Popen(
        [str(TOMCAT_HOME / "bin" / "catalina.bat"), "run"],
        env=env,
        stdout=log_file,
        stderr=subprocess.STDOUT,
        creationflags=subprocess.CREATE_NEW_PROCESS_GROUP if os.name == "nt" else 0,
    )

    base_url = f"http://127.0.0.1:{port}/techcert-api/api"
    client = ApiClient(base_url=base_url, db_path=db_path, admin_key=TEST_ADMIN_KEY)

    deadline = time.time() + 40
    while time.time() < deadline:
        if proc.poll() is not None:
            log_file.close()
            logs = (tmp_dir / "catalina.out").read_text(encoding="utf-8", errors="replace")
            raise RuntimeError(f"Isolated Tomcat exited early ({proc.returncode}):\n{logs[-2000:]}")
        try:
            resp = client.get("/health")
            if resp.status == 200:
                return client, proc, tmp_dir
        except Exception:
            pass
        time.sleep(0.5)

    _stop_tomcat(proc, tmp_dir)
    raise TimeoutError(f"Isolated Tomcat did not become healthy on port {port}")


def _stop_tomcat(proc: subprocess.Popen, tmp_dir: Path) -> None:
    try:
        if os.name == "nt":
            subprocess.run(
                ["taskkill", "/F", "/T", "/PID", str(proc.pid)],
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
                check=False,
            )
        else:
            proc.terminate()
        proc.wait(timeout=10)
    except Exception:
        pass
    shutil.rmtree(tmp_dir, ignore_errors=True)


@pytest.fixture(scope="session")
def api_client():
    external = os.environ.get("TECHCERT_API_BASE_URL")
    if external:
        yield ApiClient(base_url=external)
        return

    client, proc, tmp_dir = _start_isolated_tomcat(test_attempt_seconds=None)
    try:
        yield client
    finally:
        _stop_tomcat(proc, tmp_dir)


@pytest.fixture(scope="session")
def expiry_api_client():
    client, proc, tmp_dir = _start_isolated_tomcat(test_attempt_seconds=2)
    try:
        yield client
    finally:
        _stop_tomcat(proc, tmp_dir)
