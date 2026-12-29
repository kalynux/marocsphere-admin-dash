import { Address } from './account';

/** What staff moderate on the marketplace: the two lists and their pages share one shape of address. */
export const LISTING_KINDS = ['products', 'experiences'] as const;
export type ListingKind = (typeof LISTING_KINDS)[number];

export const LISTING_STATUSES = ['DRAFT', 'PUBLISHED', 'UNPUBLISHED'] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const PRODUCT_CATEGORIES = [
  'TEXTILES',
  'HOME_DECOR',
  'JEWELRY',
  'POTTERY_CERAMICS',
  'LEATHERWORK',
  'METALWORK',
  'WOODWORK',
  'BEAUTY_WELLNESS',
  'FOOD_SPICES',
  'MUSICAL_INSTRUMENTS',
  'CARPETS_RUGS',
  'BASKETRY',
  'OTHER',
] as const;
export const EXPERIENCE_CATEGORIES = ['CULTURAL', 'ADVENTURE', 'CULINARY', 'NATURE', 'WELLNESS', 'HISTORICAL', 'OTHER'] as const;

export interface PhotoSize {
  url: string;
  width: number;
  height: number;
}

/** One photo in the three widths the API makes; two sizes may be the same file. */
export interface PhotoSizes {
  card: PhotoSize;
  page: PhotoSize;
  full: PhotoSize;
}

export interface ListingImage {
  id: string;
  url: string;
  cover: boolean;
  /** `null` for a photo stored before the sizes existed. */
  sizes: PhotoSizes | null;
}

export interface ProductSale {
  enabled: boolean;
  price: number | null;
  stock: number | null;
  weightGrams: number | null;
  lengthCm: number | null;
  widthCm: number | null;
  heightCm: number | null;
  customs: { hsCode: string | null; description: string | null; material: string | null; countryOfOrigin: string } | null;
}

export interface ProductWorkshop {
  enabled: boolean;
  pricePerPerson: number | null;
  durationMinutes: number | null;
  maxParticipants: number | null;
  minNoticeHours: number;
  description: string | null;
  meetingAddress: Address | null;
}

/** The artisan's answers (materials, production, logistics) and what the API worked out. */
export interface Sustainability {
  materials: {
    mainMaterial: string | null;
    rawMaterialSource: string | null;
    materialSource: string | null;
    usesNaturalDyes: boolean;
    usesRecycledMaterials: boolean;
    usesOrganicMaterials: boolean;
    recycledMaterialPercent: number | null;
    localSourcingPercent: number | null;
    productWeightKg: number | null;
  };
  production: {
    productionType: string | null;
    productionHours: number | null;
    energySource: string | null;
    usesRenewableEnergy: boolean;
    waterRecycling: boolean;
    waterUsageLiters: number | null;
    wasteRecycledPercent: number | null;
    recyclesWaste: boolean;
  };
  logistics: {
    packagingType: string | null;
    transportDistanceKm: number | null;
    usesLocalSuppliers: boolean;
    usesRecycledMaterialsPractice: boolean;
  };
  computed: {
    score: number;
    badge: string;
    carbonFootprintKg: number;
    waterUsageLiters: number;
    materialCo2: number;
    productionCo2: number;
    transportCo2: number;
    packagingCo2: number;
    assessedAt: string;
  };
}

interface ListingBase {
  id: string;
  status: ListingStatus;
  publishedAt: string | null;
  /** Whether visitors see it now. */
  onMarketplace: boolean;
  hiddenAt: string | null;
  /** Its owner reads it. */
  hiddenReason: string | null;
  /** The staff account; its owner never sees it. */
  hiddenBy: string | null;
  coverUrl: string | null;
  coverSizes: PhotoSizes | null;
  createdAt: string;
  updatedAt: string;
}

export interface ListingOwner {
  id: string;
  firstName: string | null;
  lastName: string | null;
  city: string | null;
}

export interface ProductRow extends ListingBase {
  name: string;
  category: string;
  artisanEnabled: boolean;
  sale: ProductSale | null;
  workshop: ProductWorkshop | null;
  artisan: (ListingOwner & { cooperativeName: string | null }) | null;
}

export interface ExperienceRow extends ListingBase {
  title: string;
  category: string;
  city: string | null;
  /** Whether visitors see the guide: certified, available, account enabled. */
  guideListed: boolean;
  pricePerPerson: number | null;
  guide: (ListingOwner & { ratingAverage: number; ratingCount: number }) | null;
}

export type ListingRow = ProductRow | ExperienceRow;

/** What a whole listing adds to its row. */
interface ListingPageFields {
  description: string | null;
  images: ListingImage[];
  /** What is missing to publish it: the API's English sentences. */
  publishProblems: string[];
  deletedAt: string | null;
}

export interface StaffProduct extends ProductRow, ListingPageFields {
  materials: string[];
  manufacturingProcess: string | null;
  sustainability: Sustainability | null;
}

export interface StaffExperience extends ExperienceRow, ListingPageFields {
  meetingPoint: string | null;
  durationMinutes: number | null;
  languages: string[];
  included: string[];
  notIncluded: string[];
  program: string | null;
  maxParticipants: number | null;
  minNoticeHours: number;
  bookingsCount: number;
}

export type StaffListing = StaffProduct | StaffExperience;

export function isProduct(l: ListingRow): l is ProductRow {
  return 'name' in l;
}

/** The name of a product or the title of an experience. */
export function listingName(l: ListingRow): string {
  return isProduct(l) ? l.name : l.title;
}

/** Who sells it, whatever the kind. */
export function listingOwner(l: ListingRow): ListingOwner | null {
  return isProduct(l) ? l.artisan : l.guide;
}
