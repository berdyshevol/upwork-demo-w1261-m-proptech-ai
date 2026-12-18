/**
 * SAMPLE DATA. Every property, company, person, email and phone number below
 * is synthetic. Addresses use real street names for realism but the records,
 * owners and prices are invented. Read-only seed: visitor edits live in the
 * browser (see lib/touches.ts), never here.
 */

/** "Today" is fixed so day counts in the demo never drift with the real date. */
export const TODAY = "2026-12-15";

export type City = "Austin" | "Dallas" | "Houston" | "San Antonio";
export const CITIES: City[] = ["Austin", "Dallas", "Houston", "San Antonio"];

export type PropertyType = "single-family" | "multifamily" | "retail" | "office";
export const PROPERTY_TYPES: PropertyType[] = ["single-family", "multifamily", "retail", "office"];

export type Status = "active" | "pending" | "off-market" | "sold";
export const STATUSES: Status[] = ["active", "pending", "off-market", "sold"];

export type Source = "MLS feed" | "County records" | "CRM";

export interface Property {
  id: string;
  address: string;
  city: City;
  zip: string;
  type: PropertyType;
  units: number;
  sqft: number;
  yearBuilt: number;
  price: number;
  status: Status;
  ownerId: string;
  brokerId: string;
  listedOn: string;
  source: Source;
  features: string[];
}

export type CompanyKind = "Owner LLC" | "Owner LP" | "Family trust" | "Brokerage";

export interface Company {
  id: string;
  name: string;
  kind: CompanyKind;
  city: City;
  /** Where the owner-of-record link came from. */
  recordSource: string;
}

export type Role = "owner" | "asset manager" | "broker";

export interface Contact {
  id: string;
  name: string;
  title: string;
  companyId: string;
  role: Role;
  email: string;
  phone: string;
  /** Days before TODAY of the last logged touch; null = never contacted. */
  lastContactedDaysAgo: number | null;
  notes: string;
}

export const companies: Company[] = [
  { id: "C-01", name: "Cedar Bend Holdings LLC", kind: "Owner LLC", city: "Austin", recordSource: "Travis County deed, TX SOS filing" },
  { id: "C-02", name: "Lone Mesa Partners LLC", kind: "Owner LLC", city: "Austin", recordSource: "Travis County deed" },
  { id: "C-03", name: "Brazos Lane Retail LLC", kind: "Owner LLC", city: "Dallas", recordSource: "Dallas County deed, TX SOS filing" },
  { id: "C-04", name: "Congress Ridge Capital LLC", kind: "Owner LLC", city: "Austin", recordSource: "Travis County deed" },
  { id: "C-05", name: "Pecan Street Residential LLC", kind: "Owner LLC", city: "San Antonio", recordSource: "Bexar County deed, TX SOS filing" },
  { id: "C-06", name: "Trinity Arch Holdings LLC", kind: "Owner LLC", city: "Dallas", recordSource: "Dallas County deed" },
  { id: "C-07", name: "Elm & Akard Partners LP", kind: "Owner LP", city: "Dallas", recordSource: "Dallas County deed" },
  { id: "C-08", name: "Bayou Crest Retail LLC", kind: "Owner LLC", city: "Houston", recordSource: "Harris County deed, TX SOS filing" },
  { id: "C-09", name: "Natarajan Family Trust", kind: "Family trust", city: "Austin", recordSource: "Travis County deed" },
  { id: "C-10", name: "Ashford Family Trust", kind: "Family trust", city: "Dallas", recordSource: "Dallas County deed" },
  { id: "C-11", name: "Heights Row Residential LLC", kind: "Owner LLC", city: "Houston", recordSource: "Harris County deed" },
  { id: "C-12", name: "Gulfline Office Fund LP", kind: "Owner LP", city: "Houston", recordSource: "Harris County deed" },
  { id: "C-13", name: "Okafor Holdings LLC", kind: "Owner LLC", city: "Houston", recordSource: "Harris County deed, TX SOS filing" },
  { id: "C-14", name: "Mission Trail Retail LLC", kind: "Owner LLC", city: "San Antonio", recordSource: "Bexar County deed" },
  { id: "C-15", name: "Northline Commercial Brokerage", kind: "Brokerage", city: "Dallas", recordSource: "MLS member roster" },
  { id: "C-16", name: "Bluebonnet Realty Group", kind: "Brokerage", city: "Austin", recordSource: "MLS member roster" },
];

export const contacts: Contact[] = [
  { id: "K-01", name: "Dana Whitfield", title: "Managing Member", companyId: "C-01", role: "owner", email: "dana@cedarbend.example", phone: "(512) 555-0141", lastContactedDaysAgo: 94, notes: "Open to selling the Live Oak building if the 1031 timing works. Prefers email, mornings." },
  { id: "K-02", name: "Marcus Lee", title: "Asset Manager", companyId: "C-01", role: "asset manager", email: "marcus@cedarbend.example", phone: "(512) 555-0142", lastContactedDaysAgo: 21, notes: "Day-to-day contact for rent rolls and T-12s. Not the decision maker." },
  { id: "K-03", name: "Elena Ruiz", title: "Principal", companyId: "C-02", role: "owner", email: "elena@lonemesa.example", phone: "(512) 555-0156", lastContactedDaysAgo: 132, notes: "Asked us to circle back after Q3 refinancing closed. It has closed." },
  { id: "K-04", name: "Tom Becker", title: "Principal", companyId: "C-05", role: "owner", email: "tom@pecanstreet.example", phone: "(210) 555-0117", lastContactedDaysAgo: 45, notes: "Building a San Antonio + Austin multifamily portfolio. Buyer more than seller." },
  { id: "K-05", name: "Hannah Cho", title: "Director of Acquisitions", companyId: "C-05", role: "owner", email: "hannah@pecanstreet.example", phone: "(210) 555-0118", lastContactedDaysAgo: 71, notes: "Wants off-market 20-60 unit deals in East Austin. Sent buy box in August." },
  { id: "K-06", name: "Grant Ellison", title: "Managing Partner", companyId: "C-03", role: "owner", email: "grant@brazoslane.example", phone: "(214) 555-0163", lastContactedDaysAgo: 12, notes: "Pending sale on Barton Springs. Keep warm for the Lovers Ln center." },
  { id: "K-07", name: "Simone Patel", title: "VP Investments", companyId: "C-04", role: "owner", email: "simone@congressridge.example", phone: "(512) 555-0175", lastContactedDaysAgo: 63, notes: "Considering disposing of the San Antonio office asset. Wants a BOV." },
  { id: "K-08", name: "Derek Wu", title: "Analyst", companyId: "C-04", role: "asset manager", email: "derek@congressridge.example", phone: "(512) 555-0176", lastContactedDaysAgo: 8, notes: "Sends occupancy reports monthly." },
  { id: "K-09", name: "Monica Alvarez", title: "Principal", companyId: "C-06", role: "owner", email: "monica@trinityarch.example", phone: "(214) 555-0129", lastContactedDaysAgo: 88, notes: "Took Ross Ave off market in September; may relist in spring." },
  { id: "K-10", name: "Ben Foster", title: "General Partner", companyId: "C-07", role: "owner", email: "ben@elmakard.example", phone: "(214) 555-0190", lastContactedDaysAgo: 30, notes: "Leasing up floors 12-14. Interested in tenant-rep referrals." },
  { id: "K-11", name: "Nadia Hassan", title: "Managing Member", companyId: "C-08", role: "owner", email: "nadia@bayoucrest.example", phone: "(713) 555-0134", lastContactedDaysAgo: 140, notes: "Sold Bishop Ave. Has 1031 proceeds to place, retail or small multifamily." },
  { id: "K-12", name: "Priya Natarajan", title: "Trustee", companyId: "C-09", role: "owner", email: "priya@natarajantrust.example", phone: "(512) 555-0182", lastContactedDaysAgo: null, notes: "Inherited the Duval St house. No contact yet; record found via county deed." },
  { id: "K-13", name: "Walter Ashford", title: "Trustee", companyId: "C-10", role: "owner", email: "walter@ashfordtrust.example", phone: "(214) 555-0108", lastContactedDaysAgo: 200, notes: "Retiring, simplifying the trust's holdings." },
  { id: "K-14", name: "Carla Jensen", title: "Principal", companyId: "C-11", role: "owner", email: "carla@heightsrow.example", phone: "(713) 555-0151", lastContactedDaysAgo: 64, notes: "Montrose deal pending; financing contingency ends Jan 10." },
  { id: "K-15", name: "Victor Nguyen", title: "Asset Manager", companyId: "C-11", role: "asset manager", email: "victor@heightsrow.example", phone: "(713) 555-0152", lastContactedDaysAgo: 5, notes: "Handles inspections and vendor access." },
  { id: "K-16", name: "Ian Brooks", title: "Fund Manager", companyId: "C-12", role: "owner", email: "ian@gulfline.example", phone: "(713) 555-0197", lastContactedDaysAgo: 17, notes: "Fund life ends 2028; will sell Fannin St before then." },
  { id: "K-17", name: "Chidi Okafor", title: "Owner", companyId: "C-13", role: "owner", email: "chidi@okaforholdings.example", phone: "(713) 555-0123", lastContactedDaysAgo: 99, notes: "Owns the Yale St house plus two duplexes off-market." },
  { id: "K-18", name: "Lucia Romero", title: "Managing Member", companyId: "C-14", role: "owner", email: "lucia@missiontrail.example", phone: "(210) 555-0144", lastContactedDaysAgo: 52, notes: "Wants a national credit tenant for the end cap." },
  { id: "K-20", name: "Rachel Kim", title: "Senior Broker", companyId: "C-15", role: "broker", email: "rachel@northline.example", phone: "(214) 555-0170", lastContactedDaysAgo: 3, notes: "Dallas multifamily and retail. Co-broke friendly." },
  { id: "K-21", name: "Omar Haddad", title: "Broker", companyId: "C-15", role: "broker", email: "omar@northline.example", phone: "(713) 555-0171", lastContactedDaysAgo: 26, notes: "Houston office and retail listings." },
  { id: "K-22", name: "Jessica Turner", title: "Broker / Owner", companyId: "C-16", role: "broker", email: "jessica@bluebonnet.example", phone: "(512) 555-0160", lastContactedDaysAgo: 10, notes: "Austin multifamily specialist." },
  { id: "K-23", name: "Luis Ortega", title: "Broker", companyId: "C-16", role: "broker", email: "luis@bluebonnet.example", phone: "(210) 555-0161", lastContactedDaysAgo: 40, notes: "San Antonio, all asset types." },
];

export const properties: Property[] = [
  { id: "P-101", address: "2400 E Cesar Chavez St", city: "Austin", zip: "78702", type: "multifamily", units: 48, sqft: 41200, yearBuilt: 1984, price: 11_200_000, status: "active", ownerId: "C-01", brokerId: "K-22", listedOn: "2026-10-02", source: "MLS feed", features: ["Pool", "Covered parking", "Value-add: 30% classic units"] },
  { id: "P-102", address: "1907 Rosewood Ave", city: "Austin", zip: "78702", type: "multifamily", units: 16, sqft: 12800, yearBuilt: 1972, price: 4_350_000, status: "active", ownerId: "C-02", brokerId: "K-22", listedOn: "2026-11-14", source: "MLS feed", features: ["Walk to rail line", "Separately metered", "Laundry room"] },
  { id: "P-103", address: "811 W Live Oak St", city: "Austin", zip: "78704", type: "multifamily", units: 24, sqft: 19600, yearBuilt: 1979, price: 6_900_000, status: "off-market", ownerId: "C-01", brokerId: "K-22", listedOn: "2026-06-20", source: "County records", features: ["South Congress location", "Renovated roofs 2023"] },
  { id: "P-104", address: "4410 Duval St", city: "Austin", zip: "78751", type: "single-family", units: 1, sqft: 1840, yearBuilt: 1938, price: 865_000, status: "active", ownerId: "C-09", brokerId: "K-22", listedOn: "2026-12-01", source: "MLS feed", features: ["Hyde Park bungalow", "Detached studio", "Mature pecan trees"] },
  { id: "P-105", address: "1200 Barton Springs Rd", city: "Austin", zip: "78704", type: "retail", units: 6, sqft: 14500, yearBuilt: 1998, price: 7_400_000, status: "pending", ownerId: "C-03", brokerId: "K-22", listedOn: "2026-08-11", source: "MLS feed", features: ["Signalized corner", "100% leased", "NNN leases"] },
  { id: "P-106", address: "300 W 6th St", city: "Austin", zip: "78701", type: "office", units: 12, sqft: 38000, yearBuilt: 2006, price: 18_500_000, status: "active", ownerId: "C-04", brokerId: "K-22", listedOn: "2026-09-18", source: "MLS feed", features: ["CBD", "Structured parking", "82% leased"] },
  { id: "P-107", address: "6201 Manor Rd", city: "Austin", zip: "78723", type: "multifamily", units: 32, sqft: 27100, yearBuilt: 1986, price: 8_100_000, status: "active", ownerId: "C-05", brokerId: "K-23", listedOn: "2026-11-03", source: "MLS feed", features: ["Garden style", "New HVAC 2025", "Below-market rents"] },
  { id: "P-201", address: "3810 Gaston Ave", city: "Dallas", zip: "75246", type: "multifamily", units: 60, sqft: 52400, yearBuilt: 1982, price: 14_900_000, status: "active", ownerId: "C-06", brokerId: "K-20", listedOn: "2026-10-21", source: "MLS feed", features: ["Near Baylor medical district", "Gated", "Value-add"] },
  { id: "P-202", address: "2121 Main St", city: "Dallas", zip: "75201", type: "office", units: 20, sqft: 64000, yearBuilt: 1999, price: 22_000_000, status: "active", ownerId: "C-07", brokerId: "K-20", listedOn: "2026-07-30", source: "MLS feed", features: ["Downtown", "Lease-up upside", "Fitness center"] },
  { id: "P-203", address: "5617 W Lovers Ln", city: "Dallas", zip: "75209", type: "retail", units: 8, sqft: 18200, yearBuilt: 2001, price: 5_600_000, status: "active", ownerId: "C-03", brokerId: "K-20", listedOn: "2026-11-20", source: "MLS feed", features: ["Grocery-adjacent", "Strong traffic counts"] },
  { id: "P-204", address: "7134 Lakewood Blvd", city: "Dallas", zip: "75214", type: "single-family", units: 1, sqft: 3150, yearBuilt: 1948, price: 1_150_000, status: "pending", ownerId: "C-10", brokerId: "K-20", listedOn: "2026-10-05", source: "MLS feed", features: ["Lake views", "Updated kitchen"] },
  { id: "P-205", address: "4500 Ross Ave", city: "Dallas", zip: "75204", type: "multifamily", units: 36, sqft: 30500, yearBuilt: 1990, price: 9_800_000, status: "off-market", ownerId: "C-06", brokerId: "K-20", listedOn: "2026-05-12", source: "County records", features: ["Uptown edge", "Relist expected spring"] },
  { id: "P-206", address: "1414 N Bishop Ave", city: "Dallas", zip: "75208", type: "retail", units: 4, sqft: 7600, yearBuilt: 1946, price: 2_900_000, status: "sold", ownerId: "C-08", brokerId: "K-20", listedOn: "2026-04-02", source: "MLS feed", features: ["Bishop Arts", "Sold Sept 2026"] },
  { id: "P-301", address: "2700 Westheimer Rd", city: "Houston", zip: "77098", type: "retail", units: 10, sqft: 21900, yearBuilt: 1995, price: 8_600_000, status: "active", ownerId: "C-08", brokerId: "K-21", listedOn: "2026-09-09", source: "MLS feed", features: ["Upper Kirby", "Restaurant row"] },
  { id: "P-302", address: "1515 Hyde Park Blvd", city: "Houston", zip: "77006", type: "multifamily", units: 28, sqft: 23800, yearBuilt: 1976, price: 6_200_000, status: "active", ownerId: "C-11", brokerId: "K-21", listedOn: "2026-11-28", source: "MLS feed", features: ["Montrose", "Courtyard pool"] },
  { id: "P-303", address: "909 Fannin St", city: "Houston", zip: "77010", type: "office", units: 30, sqft: 96000, yearBuilt: 2003, price: 27_500_000, status: "active", ownerId: "C-12", brokerId: "K-21", listedOn: "2026-08-25", source: "MLS feed", features: ["Tunnel access", "LEED Silver"] },
  { id: "P-304", address: "4802 Montrose Blvd", city: "Houston", zip: "77006", type: "multifamily", units: 12, sqft: 9800, yearBuilt: 1968, price: 3_400_000, status: "pending", ownerId: "C-11", brokerId: "K-21", listedOn: "2026-10-15", source: "MLS feed", features: ["Museum District", "Pending, financing contingency"] },
  { id: "P-305", address: "618 Yale St", city: "Houston", zip: "77007", type: "single-family", units: 1, sqft: 2210, yearBuilt: 1925, price: 725_000, status: "active", ownerId: "C-13", brokerId: "K-21", listedOn: "2026-12-06", source: "MLS feed", features: ["Heights", "Original hardwoods"] },
  { id: "P-401", address: "1101 Broadway", city: "San Antonio", zip: "78215", type: "multifamily", units: 44, sqft: 38900, yearBuilt: 2008, price: 9_100_000, status: "active", ownerId: "C-05", brokerId: "K-23", listedOn: "2026-10-29", source: "MLS feed", features: ["Pearl district", "Stabilized 95%"] },
  { id: "P-402", address: "210 E Houston St", city: "San Antonio", zip: "78205", type: "office", units: 9, sqft: 24500, yearBuilt: 1928, price: 6_750_000, status: "off-market", ownerId: "C-04", brokerId: "K-23", listedOn: "2026-03-14", source: "County records", features: ["Historic", "Owner wants a BOV"] },
  { id: "P-403", address: "3218 Fredericksburg Rd", city: "San Antonio", zip: "78201", type: "retail", units: 5, sqft: 9400, yearBuilt: 1987, price: 2_400_000, status: "active", ownerId: "C-14", brokerId: "K-23", listedOn: "2026-11-08", source: "MLS feed", features: ["End cap available", "Medical center corridor"] },
  { id: "P-404", address: "145 King William St", city: "San Antonio", zip: "78204", type: "single-family", units: 1, sqft: 2900, yearBuilt: 1890, price: 1_050_000, status: "active", ownerId: "C-10", brokerId: "K-23", listedOn: "2026-11-22", source: "MLS feed", features: ["King William historic district", "Victorian"] },
];

export const propertyById = (id: string) => properties.find((p) => p.id === id);
export const companyById = (id: string) => companies.find((c) => c.id === id);
export const contactById = (id: string) => contacts.find((c) => c.id === id);
export const contactsOf = (companyId: string) => contacts.filter((c) => c.companyId === companyId);
export const propertiesOf = (companyId: string) => properties.filter((p) => p.ownerId === companyId);
