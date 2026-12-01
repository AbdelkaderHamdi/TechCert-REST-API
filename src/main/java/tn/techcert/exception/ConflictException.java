package tn.techcert.exception;

public class ConflictException extends ApiException {

    private static final long serialVersionUID = 1L;
    public ConflictException(String message) {
        super(409, message);
    }
}