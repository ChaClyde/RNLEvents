import AxiosInstance, { backendOrigin } from "./AxiosInstance";

export interface LoginPayload {
  login: string;
  password: string;
}

export const AuthService = {
  csrf: () =>
    AxiosInstance.get(`${backendOrigin}/sanctum/csrf-cookie`, {
      baseURL: "",
    }),

  login: (payload: LoginPayload) =>
    AxiosInstance.post("/auth/login", payload),

  confirmTwoFactor: (challenge: string, code: string) =>
    AxiosInstance.post("/auth/two-factor", { challenge, code }),

  logout: () => AxiosInstance.post("/auth/logout"),

  me: () => AxiosInstance.get("/auth/me"),

  forgotPassword: (channel: "email" | "phone", credential: string) =>
    AxiosInstance.post("/auth/forgot-password", { channel, credential }),

  emailVerificationCsrf: () =>
    AxiosInstance.get("/auth/forgot-password/csrf-cookie"),

  sendPasswordResetLink: (email: string) =>
    AxiosInstance.post("/auth/forgot-password/email", { email }),

  completePasswordResetLink: (
    token: string,
    password: string,
    passwordConfirmation: string,
  ) =>
    AxiosInstance.post("/auth/forgot-password/email/complete", {
      token,
      password,
      password_confirmation: passwordConfirmation,
    }),

  resendPasswordCode: (resetId: string) =>
    AxiosInstance.post("/auth/forgot-password/resend", { reset_id: resetId }),

  verifyPasswordCode: (resetId: string, code: string) =>
    AxiosInstance.post("/auth/forgot-password/verify", { reset_id: resetId, code }),

  resetPassword: (
    resetId: string,
    grant: string,
    password: string,
    passwordConfirmation: string,
  ) =>
    AxiosInstance.post("/auth/forgot-password/reset", {
      reset_id: resetId,
      grant,
      password,
      password_confirmation: passwordConfirmation,
    }),
};

export default AuthService;
