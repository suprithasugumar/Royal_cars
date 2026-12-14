export type FuelType =
  | 'Petrol'
  | 'Diesel'
  | 'CNG'
  | 'Diesel+CNG'
  | 'Petrol+CNG'
  | 'Electric';
export type Transmission = 'Manual' | 'Automatic';
export type BoardType = 'T_BOARD';
export type OwnersOption = '1st' | '2nd' | '3rd';
export type CarStatus = 'AVAILABLE' | 'SOLD';
export type EnquiryType = 'TEST_DRIVE' | 'CALLBACK' | 'SELL_CAR' | 'GENERAL';
export type EnquiryStatus = 'NEW' | 'CONTACTED';

export interface StaffUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: 'MANAGER' | 'STAFF' | string;
}

export interface CarPhoto {
  id: string;
  carId: string;
  url: string;
  position: number;
}

export interface CarSpinFrame {
  id: string;
  carId: string;
  index: number;
  url: string;
  urlSmall: string;
}

export interface Car {
  id: string;
  title: string;
  brand: string;
  model: string;
  year: number;
  price: number;
  formattedPrice: string;
  kmDriven: number;
  fuelType: FuelType;
  transmission: Transmission;
  boardType: BoardType;
  owners: OwnersOption;
  registrationNumber: string;
  fcValidTill: string | null;
  permitValidTill: string | null;
  insuranceValidTill: string | null;
  insuranceType: string | null;
  description: string;
  featured: boolean;
  status: CarStatus;
  soldAt: string | null;
  spinFrameCount?: number;
  modelGlbUrl?: string | null;
  spinVideoUrl?: string | null;
  createdAt: string;
  updatedAt: string;
  photos: CarPhoto[];
  spinFrames?: CarSpinFrame[];
}

export interface SellRequestDetail {
  id: string;
  enquiryId: string;
  brandModel: string;
  registrationYear: number;
  boardType: BoardType;
  fuelType: FuelType;
  kmDriven: number;
  registrationNumber: string;
  ownerName: string;
  mobile: string;
  localityAndExpectedPrice: string;
  createdAt: string;
}

export interface Enquiry {
  id: string;
  type: EnquiryType;
  name: string;
  phone: string;
  carId: string | null;
  message: string | null;
  preferredDate: string | null;
  status: EnquiryStatus;
  createdAt: string;
  car: {
    id: string;
    title: string;
    registrationNumber: string;
    price: number;
  } | null;
  sellRequest: SellRequestDetail | null;
}

export interface ShowroomSettings {
  id: number;
  dealershipName: string;
  contactPerson: string;
  phone: string;
  address: string;
  whatsappNumber: string;
  openingHours: string;
  mapUrl: string;
  newEnquiryAlerts: boolean;
  autoHideSoldDays: number | null;
}

export interface AdminStats {
  totalCars: number;
  availableCars: number;
  soldCars: number;
  newEnquiries: number;
  totalEnquiries: number;
  enquiriesLast7Days: Array<{
    date: string;
    label: string;
    count: number;
  }>;
}

export interface PaginatedResponse<T> {
  data: T[];
  counts?: {
    all: number;
    available?: number;
    sold?: number;
    new?: number;
    contacted?: number;
  };
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CarWritePayload {
  title: string;
  brand: string;
  model: string;
  year: number;
  price: number;
  kmDriven: number;
  fuelType: FuelType;
  transmission: Transmission;
  boardType: BoardType;
  owners: OwnersOption;
  registrationNumber: string;
  fcValidTill?: string | null;
  permitValidTill?: string | null;
  insuranceValidTill?: string | null;
  insuranceType?: string | null;
  description: string;
  featured: boolean;
  status: CarStatus;
}
