'use strict';
// key|Hindi|English|Gujarati  (key ending * = long sentence)
const I18N = Object.fromEntries(`
granth|ग्रंथ|Granth|ગ્રંથ
puran|पुराण|Puran|પુરાણ
ved|वेद|Ved|વેદ
articles|लेख|Articles|લેખ
granth_d|रामायण, महाभारत, गीता जैसे ग्रंथ|Ramayana, Mahabharata, Gita and more|રામાયણ, મહાભારત, ગીતા જેવા ગ્રંથો
puran_d|महापुराण और उपपुराण|Mahapuranas and Upapuranas|મહાપુરાણ અને ઉપપુરાણ
ved_d|ऋग, यजुर, साम, अथर्व वेद|Rig, Yajur, Sama and Atharva Veda|ઋગ, યજુર, સામ, અથર્વ વેદ
articles_d|विषय के अनुसार लेख|Articles by topic|વિષય પ્રમાણે લેખ
items|आइटम|Items|આઇટમ
empty|अभी कोई सामग्री नहीं है।|Nothing here yet.|હજી કોઈ સામગ્રી નથી.
New Folder|नया फ़ोल्डर|New Folder|નવું ફોલ્ડર
New Page|नया पृष्ठ|New Page|નવું પાનું
Folder|फ़ोल्डर|Folder|ફોલ્ડર
Home|मुखपृष्ठ|Home|મુખપૃષ્ઠ
Khoj|खोज|Search|શોધ
search_ph|ग्रंथ, अध्याय या शब्द खोजें|Search granth, chapter or word|ગ્રંથ, અધ્યાય કે શબ્દ શોધો
search_btn|खोजें|Search|શોધો
lang|भाषा|Language|ભાષા
owner|स्वामी मोड|Owner mode|માલિક મોડ
ownername|स्वामी|Owner|માલિક
tagline|भारतीय पौराणिक ज्ञान का संग्रह|A collection of Indian mythological knowledge|ભારતીય પૌરાણિક જ્ઞાનનો સંગ્રહ
channels|हमारे YouTube चैनल|Our YouTube Channels|અમારી YouTube ચેનલો
rights|सर्वाधिकार सुरक्षित।|All rights reserved.|સર્વ હક સ્વાધીન.
Bharatiya pauranik gyan, ek jagah|भारतीय पौराणिक ज्ञान, एक जगह|Indian mythology, in one place|ભારતીય પૌરાણિક જ્ઞાન, એક જ જગ્યાએ
Granth, Puran, Ved aur lekh*|हर पाठ के साथ उसके चित्र और वीडियो। पढ़ें और डाउनलोड करें।|Every text with its images and videos. Read and download.|દરેક લખાણ સાથે તેનાં ચિત્ર અને વીડિયો. વાંચો અને ડાઉનલોડ કરો.
Haal hi me jude ya badle pages|हाल ही में जुड़े या बदले पृष्ठ|Recently updated pages|તાજેતરમાં બદલાયેલાં પાનાં
Abhi koi page nahi hai.*|अभी कोई पृष्ठ नहीं है।|No pages yet.|હજી કોઈ પાનું નથી.
Kuch galat ho gaya.|कुछ गलत हो गया।|Something went wrong.|કંઈક ખોટું થયું.
Ye page nahi mila.|यह पृष्ठ नहीं मिला।|Page not found.|આ પાનું મળ્યું નથી.
Ye granth/category nahi mili.|यह ग्रंथ नहीं मिला।|Granth not found.|આ ગ્રંથ મળ્યો નથી.
Ye section maujood nahi hai.|यह विभाग मौजूद नहीं है।|This section does not exist.|આ વિભાગ નથી.
Page nahi khul paya|पृष्ठ नहीं खुल पाया|Could not open page|પાનું ખૂલ્યું નહીં
Home par jayein|मुखपृष्ठ पर जाएँ|Go to Home|મુખપૃષ્ઠ પર જાઓ
Text download karein|पाठ डाउनलोड करें|Download text|લખાણ ડાઉનલોડ કરો
Download|डाउनलोड|Download|ડાઉનલોડ
Delete|हटाएँ|Delete|કાઢી નાખો
Delete karein|हटाएँ|Delete|કાઢી નાખો
Badlav karein|संपादित करें|Edit / Rename|ફેરફાર કરો
Badlav save karein|सहेजें|Save changes|ફેરફાર સાચવો
Save karein|सहेजें|Save|સાચવો
Raddh karein|रद्द करें|Cancel|રદ કરો
Jodein|जोड़ें|Add|ઉમેરો
Upload karein|अपलोड करें|Upload|અપલોડ કરો
Aakhri badlav: |अंतिम बदलाव: |Last updated: |છેલ્લો ફેરફાર: 
Is page par abhi text nahi hai.|इस पृष्ठ पर पाठ नहीं है।|No text on this page.|આ પાના પર લખાણ નથી.
Peele rang ke text par click karein,*|पीले पाठ पर टैप करके उसका मीडिया देखें।|Tap highlighted text to see its media.|પીળા લખાણ પર ટૅપ કરી તેનું મીડિયા જુઓ.
Kisi bhi text ko mouse*|पाठ चुनकर चित्र/वीडियो जोड़ें।|Select text to attach an image or video.|લખાણ પસંદ કરી ચિત્ર/વીડિયો ઉમેરો.
Media|मीडिया|Media|મીડિયા
Chune hue text ki media|चुने पाठ का मीडिया|Media for selected text|પસંદ કરેલા લખાણનું મીડિયા
Poore page ki sab media dekhein|सारा मीडिया देखें|Show all media|બધું મીડિયા જુઓ
Is page par abhi koi image ya video nahi hai.|कोई चित्र या वीडियो नहीं है।|No image or video.|કોઈ ચિત્ર કે વીડિયો નથી.
 image/video is page par| चित्र/वीडियो इस पृष्ठ पर| images/videos on this page| ચિત્ર/વીડિયો આ પાના પર
Text par jaayein|पाठ पर जाएँ|Go to text|લખાણ પર જાઓ
Poore page ke liye media jodein|पृष्ठ के लिए मीडिया जोड़ें|Add page media|પાના માટે મીડિયા ઉમેરો
Is text ke liye Image/Video jodein|इस पाठ के लिए चित्र/वीडियो जोड़ें|Attach image/video to this text|આ લખાણ માટે ચિત્ર/વીડિયો ઉમેરો
Poore page ke liye Image/Video jodein|चित्र/वीडियो जोड़ें|Add image/video|ચિત્ર/વીડિયો ઉમેરો
Image ya video|चित्र या वीडियो|Image or video|ચિત્ર કે વીડિયો
Vivaran (optional)|विवरण (वैकल्पिक)|Caption (optional)|વિવરણ (વૈકલ્પિક)
Granth / Category|ग्रंथ / श्रेणी|Granth / Category|ગ્રંથ / શ્રેણી
Kuch nahi mila.*|कुछ नहीं मिला।|No results.|કંઈ મળ્યું નથી.
Is page ko uske media ke saath delete karein?|इसे अंदर की सारी सामग्री सहित हटाएँ?|Delete this and everything inside it?|આને અંદરની બધી સામગ્રી સાથે કાઢવું છે?
`.trim().split('\n').map(l => { const [k, ...v] = l.split('|'); return [k, v]; }));
function t(k) {
  const i = { hi: 0, en: 1, gu: 2 }[localStorage.getItem('im-lang')] || 0;
  return I18N[k] ? I18N[k][i] : k;
}
function applyStatic() {
  const q = s => document.querySelector(s), set = (s, v) => { if (q(s)) q(s).textContent = v; };
  q('#search-input').placeholder = t('search_ph');
  set('#search-form button', t('search_btn'));
  q('.language-picker').firstChild.textContent = t('lang') + ' ';
  set('#owner-badge', t('owner'));
  set('.footer-inner p', t('tagline'));
  set('.footer-inner strong', t('ownername') + ':');
  set('.footer-inner h3', t('channels'));
  q('.footer-bottom').lastChild.textContent = ' Indian Mythology · ' + t('rights');
  set('#sel-btn', t('Is text ke liye Image/Video jodein'));
  document.querySelectorAll('#side-nav a span').forEach(el => { el.textContent = t(el.parentNode.dataset.key); });
}
