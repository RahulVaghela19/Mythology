'use strict';
// Sections of the website (shared by server and static exporter)
const SECTIONS = [
  { key: 'granth',  name: 'Granth',   hi: 'ग्रंथ',   desc: 'Ramayan, Mahabharat, Gita jaise granth aur unke adhyay', child: 'Adhyay' },
  { key: 'puran',   name: 'Puran',    hi: 'पुराण',   desc: 'Mahapuran aur Upapuran, adhyay ke saath', child: 'Adhyay' },
  { key: 'ved',     name: 'Ved',      hi: 'वेद',     desc: 'Rig, Yajur, Sam, Atharva aur unke sukta', child: 'Sukta' },
  { key: 'articles',name: 'Articles', hi: 'लेख',     desc: 'Vishay ke hisab se lekh (category me baante hue)', child: 'Lekh' },
];

module.exports = { SECTIONS };
