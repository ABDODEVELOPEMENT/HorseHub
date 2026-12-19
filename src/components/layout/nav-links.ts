export const PRIMARY_NAV = [
  { href: "/horses-for-sale", label: "Horses" },
  { href: "/equipment", label: "Equipment" },
  { href: "/breeds", label: "Breeds" },
  { href: "/disciplines", label: "Disciplines" },
  { href: "/stables", label: "Stables" },
  { href: "/blog", label: "Journal" },
] as const;

export const FOOTER_NAV = [
  {
    title: "Marketplace",
    links: [
      { href: "/horses-for-sale", label: "All horses for sale" },
      { href: "/horses-for-sale?sort=newest", label: "New listings" },
      { href: "/equipment", label: "Tack & equipment" },
      { href: "/breeds", label: "Breeds" },
      { href: "/disciplines", label: "Disciplines" },
      { href: "/stables", label: "Stables directory" },
    ],
  },
  {
    title: "Sellers",
    links: [
      { href: "/pricing", label: "Sell your horse" },
      { href: "/dashboard/equipment/new", label: "Sell equipment" },
      { href: "/pricing", label: "Membership & pricing" },
      { href: "/about#verification", label: "Verification" },
    ],
  },
  {
    title: "HorseHub",
    links: [
      { href: "/about", label: "About" },
      { href: "/blog", label: "Journal" },
      { href: "/contact", label: "Contact" },
      { href: "/about#credits", label: "Photography credits" },
    ],
  },
] as const;
