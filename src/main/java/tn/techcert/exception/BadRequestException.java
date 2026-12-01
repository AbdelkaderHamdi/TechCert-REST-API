package tn.techcert.exception;

public class BadRequestException extends ApiException {

    private static final long serialVersionUID = 1L;
    public BadRequestException(String message) {
        super(400, message);
    }
}