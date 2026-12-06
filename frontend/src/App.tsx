import { useState } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { MainLayout } from './layouts/MainLayout';
import { AppRouter } from './routes/AppRouter';

export function App() {
  const [refreshToken, setRefreshToken] = useState(0);

  return (
    <BrowserRouter>
      <MainLayout onMockStateChanged={() => setRefreshToken((n) => n + 1)}>
        <AppRouter refreshToken={refreshToken} />
      </MainLayout>
    </BrowserRouter>
  );
}

export default App;
