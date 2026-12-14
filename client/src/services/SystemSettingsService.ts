import AxiosInstance from "./AxiosInstance";

export type BlackoutDate = { date: string; label: string };

export type SystemSettings = {
  booking: {
    min_lead_days: number;
    max_advance_days: number;
    opening_time: string; // "HH:mm" 24-hour, shown as AM/PM in the UI
    closing_time: string;
    student_republic_can_book_vehicles: boolean;
  };
  blackout_dates: BlackoutDate[];
  approval: {
    secretary_can_act_for_office_head: boolean;
  };
  security: {
    min_password_length: number;
    idle_timeout_minutes: number;
    max_failed_logins: number;
    require_2fa_for_admins: boolean;
  };
};

const SystemSettingsService = {
  load: () => AxiosInstance.get<{ data: SystemSettings }>("/settings/system"),
  update: (settings: SystemSettings) =>
    AxiosInstance.put<{ data: SystemSettings }>("/settings/system", settings),
};

export default SystemSettingsService;