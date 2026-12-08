export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 422,
  ) {
    super(message);
  }
}
export const conflict = (message: string) => new AppError('CONFLICT', message, 409);
export const forbidden = () =>
  new AppError('FORBIDDEN', 'Your account is not authorized for this action.', 403);
