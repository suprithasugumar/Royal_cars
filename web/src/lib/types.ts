export type FuelType = 'Petrol' | 'Diesel' | 'CNG' | 'Diesel+CNG' | 'Electric';
export type Transmission = 'Manual' | 'Automatic';
export type BoardType = 'OWN' | 'T_BOARD';
export type OwnersOption = '1st' | '2nd' | '3rd';
export type CarStatus = 'AVAILABLE' | 'SOLD';
export type SortOption = 'newest' | 'price_asc' | 'price_desc' | 'km_asc' | 'year_desc';

export interface CarPhoto {
  id: string;
  carId: string;
  url: string;
  position: number;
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
  createdAt: string;
  updatedAt: string;
  photos: CarPhoto[];
}

export interface BrandItem {
  brand: string;
  count: number;
}

export interface ShowroomSettings {
  dealershipName: string;
  phone: string;
  address: string;
  whatsappNumber: string;
  openingHours: string;
  mapLat: number;
  mapLng: number;
  autoHideSoldDays: number | null;
}

export interface PaginatedCarsResponse {
  data: Car[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface CarDetailResponse {
  data: Car;
  similarCars: Car[];
}

export interface CarsQueryParams {
  brand?: string;
  budgetMin?: number;
  budgetMax?: number;
  fuel?: FuelType;
  boardType?: BoardType;
  status?: CarStatus | 'ALL';
  search?: string;
  featured?: boolean;
  sort?: SortOption;
  page?: number;
  limit?: number;
}

export interface CreateEnquiryPayload {
  type: 'TEST_DRIVE' | 'CALLBACK' | 'GENERAL';
  name: string;
  phone: string;
  carId?: string;
  message?: string;
  preferredDate?: string;
}

export interface CreateSellRequestPayload {
  brandModel: string;
  registrationYear: number;
  boardType: BoardType;
  fuelType: FuelType;
  kmDriven: number;
  registrationNumber: string;
  ownerName: string;
  mobile: string;
  localityAndExpectedPrice: string;
}
