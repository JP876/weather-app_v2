import type { TGeneralSettings } from "../../../../atoms/types";

export type SingleSettingProps<T> = {
  value: T;
  updateSettings: (value: Partial<TGeneralSettings>) => void;
};
