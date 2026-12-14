// New catalogue v2 schema.
export interface ProductImage {
  thumb: string;
  card: string;
}

export interface Product {
  id: string;
  source_id?: string;
  name: string;
  brand: string;
  series: string; // "" when no series
  price_aud: number | null;
  currency: string;
  specs: Record<string, string>;
  image: ProductImage;
  // Derived by the loader from the leaf path.
  category?: string;
  subcategory?: string;
  subsubcategory?: string;
}

export interface BrandEntry {
  name: string;
  slug: string;
  product_count: number;
}

export interface LeafFile {
  path: string[];
  file: string;
  brands: BrandEntry[];
  series_index: Record<string, string[]>;
  products: Product[];
}

export interface SubSubCategoryMeta {
  slug: string;
  label: string;
  count: number;
  file: string;
  brands?: string[];
}

export interface SubCategoryMeta {
  slug: string;
  label: string;
  count: number;
  file?: string;
  sub_subcategories: SubSubCategoryMeta[];
  brands?: string[];
}

export interface CategoryMeta {
  slug: string;
  label: string;
  count?: number;
  file?: string;
  subcategories: SubCategoryMeta[];
  brands?: string[];
}

export interface CatalogueMeta {
  version?: string;
  total_products?: number;
  categories: CategoryMeta[];
}

// search.json entry shape
export interface SearchEntry {
  id: string;
  name: string;
  brand: string;
  series: string;
  price_aud: number | null;
  path: string[];
  file: string;
  thumb: string;
}

export interface BrandSeries {
  name: string;
  count: number;
  puffs: number | null;
  price: number | null;
  rechargeable: boolean;
  per1000: number | null;
}

export interface BrandFaq {
  q: string;
  a: string;
}

export interface BrandProductLink {
  id: string;
  name: string;
  price_aud: number | null;
  thumb: string | null;
  url: string;
}

export interface BrandData {
  slug: string;
  label: string;
  count: number;
  deviceCount: number;
  intro: string;
  series: BrandSeries[];
  faq: BrandFaq[];
  products: BrandProductLink[];
}

export interface BrandProductsData {
  brands: BrandData[];
}

export interface CityHub {
  id: string;
  address: string;
}

export interface CityNearby {
  city: string;
  state: string;
  slug: string;
}

export interface CityFaq {
  q: string;
  a: string;
}

export interface CityData {
  slug: string;
  city: string;
  state: string;
  address: string | null;
  lat: number | null;
  lng: number | null;
  hubCount: number;
  hubs: CityHub[];
  nearby: CityNearby[];
  intro: string;
  faq: CityFaq[];
}

export interface CityPagesData {
  cities: CityData[];
}

export interface InstSection {
  heading: string;
  body: string;
}

export interface InstContact {
  telegram: string;
  telegramHandle: string;
}

export interface InstPage {
  slug: string;
  label: string;
  h1: string;
  intro: string;
  sections?: InstSection[];
  faq?: CityFaq[];
  contact?: InstContact;
}

export interface InstitutionalData {
  pages: InstPage[];
}

export interface ReviewItem {
  name: string;
  initials: string;
  rating: number;
  time: string;
  text: string;
}

export interface ReviewsData {
  reviews: ReviewItem[];
}

export interface GuideSection {
  heading: string;
  body: string;
}

export interface GuideFaq {
  q: string;
  a: string;
}

export interface GuideProductLink {
  id: string;
  name: string;
}

export interface GuideLink {
  to: string;
  label: string;
}

export interface Guide {
  slug: string;
  title: string;
  metaDescription: string;
  category: string;
  date: string;
  intro: string;
  sections: GuideSection[];
  faq?: GuideFaq[];
  relatedProducts?: GuideProductLink[];
  links?: GuideLink[];
}

export interface GuidesData {
  guides: Guide[];
}

export interface ListItem {
  productId: string;
  quantity: number;
  /** Ids produits des saveurs choisies dans un pack MÉLANGÉ (longueur = quantity).
      Absent → pack homogène (productId répété), comportement d'origine. */
  flavors?: string[];
}
