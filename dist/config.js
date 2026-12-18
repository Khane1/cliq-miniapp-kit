// Change these two values to rebrand the whole storefront.
export const STORE_NAME = 'Sharpie';
export const STORE_CITY = 'Kampala';

// Only these Google/email accounts can open the admin dashboard. Everyone else is signed out and rejected.
// Keep this list the same as the one in firestore.rules and storage.rules (the rules are what truly protect your data).
export const ADMIN_EMAILS = ['philipmugz81@gmail.com'];