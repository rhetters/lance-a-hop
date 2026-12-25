// Tips to the maker. Both stores want these paid through them, so on the website the page is
// there to look at, but closed. The store apps will fill in `shop`; see docs/phone-apps.md. A tip gives nothing in return but thanks.
//
// A shop has `prices()`, which gives the price of each of TIPS as the store words it, and `give(i)`,
// which gives true once paid and false if the player thought better of it. With `closed` nothing can be paid yet.
const prices = async () => ['$1', '$4', '$8'];

const pretend = {
  prices,
  give: async () => true,
};

// On the dev server with ?debug&pay, to see how it looks. No money is involved.
const trying = import.meta.env.DEV && new URLSearchParams(window.location.search).has('pay');

export const shop = trying ? pretend : { prices, closed: true };
