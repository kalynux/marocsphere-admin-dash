import { ListingImage, PhotoSizes } from './listing';

/** A text in the three languages of the public site. */
export interface Texts {
  fr: string;
  en: string;
  ar: string;
}

export type PostTagType = 'LANDMARK' | 'GUIDE' | 'ARTISAN' | 'EXPERIENCE' | 'ITINERARY';

export interface PostTag {
  type: PostTagType;
  id: string;
  title: string;
  /** What a trip's page is opened with on the site; `null` for the others. */
  shareToken: string | null;
}

/** A traveller's post, as staff see it. Drafts are never shown to them. */
export interface StaffPost {
  id: string;
  /** Plain text, as typed; `null` for photos alone. */
  text: string | null;
  images: ListingImage[];
  author: { userId: string; clientId: string | null; name: string | null; email: string | null; enabled: boolean };
  /** `null` for none, or for an archived one. */
  group: { id: string; slug: string; name: Texts } | null;
  tags: PostTag[];
  likeCount: number;
  /** Whether visitors see it now. */
  onSite: boolean;
  hiddenAt: string | null;
  /** What staff wrote, which its author reads; `null` when its reports hid it. */
  hiddenReason: string | null;
  hiddenBy: string | null;
  /** Its reports hid it and nobody has looked at it yet. */
  hiddenAutomatically: boolean;
  /** When staff left it on the site: its reports no longer hide it by themselves. */
  checkedAt: string | null;
  publishedAt: string;
}

/** What staff write of a group. A `PUT` replaces it all. */
export interface GroupChange {
  name: Texts;
  description: Texts;
  position: number;
}

export interface InterestGroup {
  id: string;
  /** Its address on the site, chosen once. */
  slug: string;
  name: Texts;
  description: Texts;
  cover: PhotoSizes | null;
  /** Its place in the list, smallest first. */
  position: number;
  memberCount: number;
  postCount: number;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}
