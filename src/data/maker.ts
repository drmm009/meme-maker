// The words and settings of the Meet the maker sheet (components/MakerSheet.tsx): found by tapping the
// cube logo five times, or from "Made with ♥" at the foot of the sign-in sheet. Edit them here.

export interface MakerLink {
  // What the link is, as shown: "Instagram", "X", "GitHub".
  label: string;
  url: string;
}

export interface MakerSupport {
  // Off for now: the Help keep it free section is hidden whatever is filled in below.
  show: boolean;
  // A UPI ID (name@bank). On a phone, Help keep it free opens the UPI app with it filled in; elsewhere
  // it shows the ID to copy.
  upiId: string;
  // The name UPI apps show for the payee.
  upiName: string;
  // Amounts offered, in rupees; the payer can still change it in their UPI app.
  upiAmounts: number[];
  // A Buy Me a Coffee, Ko-fi or similar page, for people outside India.
  supportUrl: string;
}

export const MAKER = {
  // Words between asterisks show in orange.
  intro: 'I’m just another software developer who loves memes.',
  built: 'I built *Meme Studio* as my little contribution to the meme community, to make creating and sharing memes a little easier.',
  quote: 'It’s my way of giving back to a community that never fails to *make me laugh*.',
  outro: 'Hope you have fun with it!',
  signoff: 'Stay meme-y',
  // Where ideas, feature wishes and complaints go. Until it's filled in, Email me says it's coming soon.
  feedbackEmail: '',
  // Shown as buttons under the note; none yet.
  links: [] as MakerLink[],
  support: {
    show: false,
    upiId: '',
    upiName: '',
    upiAmounts: [49, 99, 199],
    supportUrl: '',
  } as MakerSupport,
};

export const hasSupport = (s: MakerSupport = MAKER.support): boolean => Boolean(s.upiId || s.supportUrl);

// A UPI payment link (upi://pay), which a phone hands to its UPI app.
export const upiLink = (s: MakerSupport, amount?: number): string => {
  const params = new URLSearchParams({ pa: s.upiId, pn: s.upiName, cu: 'INR', tn: 'Keep Meme Studio free' });
  if (amount) params.set('am', String(amount));
  return `upi://pay?${params.toString()}`;
};

// An email to the feedback address, with a subject filled in.
export const feedbackLink = (email: string): string =>
  `mailto:${email}?subject=${encodeURIComponent('Meme Studio: an idea, a wish or a complaint')}`;
