export type AddressItem = {
  id: string;
  label: string;
  detail: string;
  lat?: number;
  lng?: number;
  isDefault?: boolean;
  contactName?: string;
  phone?: string;
  note?: string;
  /** Địa chỉ lấy từ GPS — không lưu vào danh sách đã lưu trừ khi user thêm. */
  fromCurrentLocation?: boolean;
};
