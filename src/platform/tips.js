// Tips to the maker. Both stores want these paid through them, so on the website the page is there to look at, but
// closed. A tip gives nothing in play. See docs/phone-apps.md.
import { NativePurchases, PURCHASE_TYPE } from '@capgo/native-purchases';
import { TIPS } from '../data/notices.js';
import { inApp } from './home.js';
import { createShop } from './shop.js';

const prices = async () => ['$1', '$4', '$8'];
// On the dev server with ?debug&pay, to see how it looks. No money is involved.
const trying = import.meta.env.DEV && new URLSearchParams(window.location.search).has('pay');
const pretend = { prices, listen() {}, give: async () => 'given', settle() {} };
const website = { prices, listen() {}, closed: true, settle() {} };

const real = () => createShop(NativePurchases, TIPS.map(({ id }) => id), PURCHASE_TYPE.INAPP);

export const shop = inApp ? real() : trying ? pretend : website;
