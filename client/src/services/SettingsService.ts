import AxiosInstance from "./AxiosInstance";

export interface AccountSecurity {
  username: string;
  last_login_at: string | null;
  last_activity_at: string | null;
  two_factor_enabled: boolean;
  two_factor_pending: boolean;
}

export interface LoginSession {
  user_session_id: number;
  ip_address: string | null;
  user_agent: string | null;
  last_seen_at: string | null;
  current: boolean;
}

const SettingsService = {
  account: () =>
    AxiosInstance.get<{ data: AccountSecurity }>("/settings/account"),
  changePassword: (payload: {
    current_password: string;
    new_password: string;
    new_password_confirmation: string;
  }) => AxiosInstance.put("/settings/password", payload),
  beginTwoFactor: () =>
    AxiosInstance.post<{ data: { secret: string; account: string; issuer: string } }>(
      "/settings/two-factor",
    ),
  confirmTwoFactor: (code: string) =>
    AxiosInstance.post("/settings/two-factor/confirm", { code }),
  disableTwoFactor: (current_password: string) =>
    AxiosInstance.delete("/settings/two-factor", { data: { current_password } }),
  sessions: () =>
    AxiosInstance.get<{ data: LoginSession[] }>("/settings/sessions"),
  revokeSession: (id: number) => AxiosInstance.delete(`/settings/sessions/${id}`),
};

export default SettingsService;
