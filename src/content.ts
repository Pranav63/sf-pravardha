// Public-facing copy. Update this file to change the site's wording and contact details.
// Phrases between *asterisks* light up as the visitor scrolls. Keep them to one to three per paragraph.
export const company = {
  name: 'Pravardha Advisors',
  email: 'Pravardha.Advisors@gmail.com',
  location: 'Ras Al Khaimah, United Arab Emirates',
  address: 'VUNE2201, Compass Building, Al Hulaila Industrial Zone-FZ, Ras Al Khaimah, UAE',
  hero: {
    title: ['Clarity across', 'borders'],
    description: '*Corporate structuring*, *trade finance* and *cross-border advisory*. We bring the pieces together, so your business can move forward.',
  },
  introduction: {
    heading: 'Ambition opens doors. The right structure keeps them open.',
    text: 'Opportunity rarely sits within one border, one institution or one discipline. We connect *commercial understanding* with *practical execution* to help businesses navigate what comes next.',
  },
  partner: {
    name: 'Parul Gupta',
    title: 'Managing Partner',
    heading: 'Good advice starts with understanding',
    text: 'Parul brings a perspective shaped by *strategic advisory in India* and *trade finance consultancy* across Singapore, Dubai, Asia and the GCC. Her work connects commercial strategy, financing requirements and the relationships that move a transaction forward.',
    note: '*Direct involvement. Considered advice.* From the first conversation to the details of execution.',
  },
  contact: {
    heading: 'Let’s give your next move a clear direction',
    description: 'A new market. A complex transaction. Or a question you’re still working through.',
    invitation: 'Tell Parul what you have in mind. We’ll start by *understanding your business* and what you want to do next.',
  },
};

// Each service is a chapter of the voyage. `shots` names its scenes in src/voyage/shots.ts.
export const services = [
  {
    id: 'structure', title: 'Corporate structuring', shots: 'lifted stowed', side: 'left',
    lead: 'Built around your business. And beyond.',
    description: 'Bring your commercial ambitions and operating structure *into alignment*, with a considered approach to *jurisdictions, entities and international expansion*.',
    details: ['Jurisdiction and entity considerations', 'Commercial operating frameworks', 'Cross-border expansion planning'],
  },
  {
    id: 'finance', title: 'Trade finance advisory', shots: 'lamps lampsNear', side: 'right',
    lead: 'Connect the transaction. Unlock the next step.',
    description: 'Navigate transaction requirements and coordinate with *financial institutions and counterparties* to explore *finance structures suited to your trade*.',
    details: ['Letters of credit and documentary collections', 'Standby letters of credit and bank guarantees', 'Supply chain finance and working capital'],
  },
  {
    id: 'trade', title: 'Cross-border trade', shots: 'wake above', side: 'left',
    lead: 'Different markets. One connected approach.',
    description: 'Make the moving parts of international trade *work together*, from *commercial negotiations* and documentation to counterparty coordination and *execution support*.',
    details: ['Commercial negotiations and contract structuring', 'Trade documentation and execution support', 'Commercial due diligence and risk assessment'],
  },
];

// `point` is longitude and latitude for the label on the relief chart.
export const outlook = {
  heading: 'Opportunity has no borders',
  text: 'Rooted in the Gulf. Connected to the commercial possibilities beyond it.',
};
export const regions = [
  {
    id: 'gulf', name: 'The GCC', place: 'Ras Al Khaimah', above: true, shot: 'gulf', point: [55.94, 25.78], lead: 'Regional roots. A wider outlook.',
    text: 'A *Gulf-based perspective* on corporate structuring, cross-border trade and business expansion. Built around the *commercial context of your next move*.',
  },
  {
    id: 'india', name: 'India', place: 'India', above: false, shot: 'india', point: [77.6, 21.5], lead: 'Relationships that cross borders.',
    text: 'Long-standing *commercial and strategic advisory experience* in India informs a considered approach to opportunities *connecting South Asia and the Gulf*.',
  },
  {
    id: 'southeast-asia', name: 'Southeast Asia', place: 'Singapore', above: false, shot: 'southeast', point: [103.85, 1.3], lead: 'An international point of view.',
    text: 'Experience developing *trade finance opportunities* across Southeast Asia brings an international perspective to *working capital, commercial relationships and business growth*.',
  },
] as const;
