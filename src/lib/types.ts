export type CardFields = {
  name: string;
  title: string;
  company: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  notes: string;
};

export type Card = CardFields & {
  id: string;
  raw_text: string;
  tags: string[];
  front_path: string | null;
  back_path: string | null;
  latitude: number | null;
  longitude: number | null;
  city: string;
  country: string;
  scanned_at: string;
};

export const emptyFields: CardFields = {
  name: "",
  title: "",
  company: "",
  email: "",
  phone: "",
  website: "",
  address: "",
  notes: "",
};
