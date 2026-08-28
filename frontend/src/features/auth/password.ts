export const PASSWORD_HELP_TEXT = 'Use 8+ characters with uppercase, lowercase, a number, and a symbol.';

export const isStrongPassword = (value: string) =>
  value.length >= 8
  && value.length <= 128
  && /[a-z]/.test(value)
  && /[A-Z]/.test(value)
  && /\d/.test(value)
  && /[^A-Za-z0-9\s]/.test(value)
  && !/\s/.test(value);
