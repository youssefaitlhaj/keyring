import { getLang, locale } from './i18n';

/**
 * Nationalities, stored in English and shown in the app's language. French uses the feminine form, which agrees with
 * "la nationalité". One typed that isn't here is kept as typed and offered to everyone from then on.
 */
// i18n-skip: the list carries its own French
export const NATIONALITIES: [string, string][] = [
  ['Afghan', 'Afghane'], ['Albanian', 'Albanaise'], ['Algerian', 'Algérienne'], ['American', 'Américaine'], ['Andorran', 'Andorrane'], // i18n-skip
  ['Angolan', 'Angolaise'], ['Antiguan', 'Antiguaise'], ['Argentinian', 'Argentine'], ['Armenian', 'Arménienne'], ['Australian', 'Australienne'], // i18n-skip
  ['Austrian', 'Autrichienne'], ['Azerbaijani', 'Azerbaïdjanaise'], ['Bahamian', 'Bahamienne'], ['Bahraini', 'Bahreïnienne'], ['Bangladeshi', 'Bangladaise'], // i18n-skip
  ['Barbadian', 'Barbadienne'], ['Belarusian', 'Biélorusse'], ['Belgian', 'Belge'], ['Belizean', 'Bélizienne'], ['Beninese', 'Béninoise'], // i18n-skip
  ['Bhutanese', 'Bhoutanaise'], ['Bolivian', 'Bolivienne'], ['Bosnian', 'Bosnienne'], ['Botswanan', 'Botswanaise'], ['Brazilian', 'Brésilienne'], // i18n-skip
  ['British', 'Britannique'], ['Bruneian', 'Brunéienne'], ['Bulgarian', 'Bulgare'], ['Burkinabe', 'Burkinabée'], ['Burmese', 'Birmane'], // i18n-skip
  ['Burundian', 'Burundaise'], ['Cambodian', 'Cambodgienne'], ['Cameroonian', 'Camerounaise'], ['Canadian', 'Canadienne'], ['Cape Verdean', 'Cap-verdienne'], // i18n-skip
  ['Central African', 'Centrafricaine'], ['Chadian', 'Tchadienne'], ['Chilean', 'Chilienne'], ['Chinese', 'Chinoise'], ['Colombian', 'Colombienne'], // i18n-skip
  ['Comorian', 'Comorienne'], ['Congolese (Congo)', 'Congolaise (Congo)'], ['Congolese (DRC)', 'Congolaise (RDC)'], ['Costa Rican', 'Costaricienne'], ['Croatian', 'Croate'], // i18n-skip
  ['Cuban', 'Cubaine'], ['Cypriot', 'Chypriote'], ['Czech', 'Tchèque'], ['Danish', 'Danoise'], ['Djiboutian', 'Djiboutienne'], // i18n-skip
  ['Dominican', 'Dominicaine'], ['Dutch', 'Néerlandaise'], ['Ecuadorian', 'Équatorienne'], ['Egyptian', 'Égyptienne'], ['Emirati', 'Émirienne'], // i18n-skip
  ['Equatorial Guinean', 'Équatoguinéenne'], ['Eritrean', 'Érythréenne'], ['Estonian', 'Estonienne'], ['Eswatini', 'Eswatinienne'], ['Ethiopian', 'Éthiopienne'], // i18n-skip
  ['Fijian', 'Fidjienne'], ['Filipino', 'Philippine'], ['Finnish', 'Finlandaise'], ['French', 'Française'], ['Gabonese', 'Gabonaise'], // i18n-skip
  ['Gambian', 'Gambienne'], ['Georgian', 'Géorgienne'], ['German', 'Allemande'], ['Ghanaian', 'Ghanéenne'], ['Greek', 'Grecque'], // i18n-skip
  ['Grenadian', 'Grenadienne'], ['Guatemalan', 'Guatémaltèque'], ['Guinean', 'Guinéenne'], ['Guinea-Bissauan', 'Bissaoguinéenne'], ['Guyanese', 'Guyanienne'], // i18n-skip
  ['Haitian', 'Haïtienne'], ['Honduran', 'Hondurienne'], ['Hungarian', 'Hongroise'], ['Icelandic', 'Islandaise'], ['Indian', 'Indienne'], // i18n-skip
  ['Indonesian', 'Indonésienne'], ['Iranian', 'Iranienne'], ['Iraqi', 'Irakienne'], ['Irish', 'Irlandaise'], ['Israeli', 'Israélienne'], // i18n-skip
  ['Italian', 'Italienne'], ['Ivorian', 'Ivoirienne'], ['Jamaican', 'Jamaïcaine'], ['Japanese', 'Japonaise'], ['Jordanian', 'Jordanienne'], // i18n-skip
  ['Kazakh', 'Kazakhe'], ['Kenyan', 'Kényane'], ['Kiribati', 'Kiribatienne'], ['Kosovar', 'Kosovare'], ['Kuwaiti', 'Koweïtienne'], // i18n-skip
  ['Kyrgyz', 'Kirghize'], ['Lao', 'Laotienne'], ['Latvian', 'Lettone'], ['Lebanese', 'Libanaise'], ['Lesotho', 'Lesothane'], // i18n-skip
  ['Liberian', 'Libérienne'], ['Libyan', 'Libyenne'], ['Liechtensteiner', 'Liechtensteinoise'], ['Lithuanian', 'Lituanienne'], ['Luxembourgish', 'Luxembourgeoise'], // i18n-skip
  ['Malagasy', 'Malgache'], ['Malawian', 'Malawienne'], ['Malaysian', 'Malaisienne'], ['Maldivian', 'Maldivienne'], ['Malian', 'Malienne'], // i18n-skip
  ['Maltese', 'Maltaise'], ['Marshallese', 'Marshallaise'], ['Mauritanian', 'Mauritanienne'], ['Mauritian', 'Mauricienne'], ['Mexican', 'Mexicaine'], // i18n-skip
  ['Micronesian', 'Micronésienne'], ['Moldovan', 'Moldave'], ['Monegasque', 'Monégasque'], ['Mongolian', 'Mongole'], ['Montenegrin', 'Monténégrine'], // i18n-skip
  ['Moroccan', 'Marocaine'], ['Mozambican', 'Mozambicaine'], ['Namibian', 'Namibienne'], ['Nauruan', 'Nauruane'], ['Nepalese', 'Népalaise'], // i18n-skip
  ['New Zealander', 'Néo-zélandaise'], ['Nicaraguan', 'Nicaraguayenne'], ['Nigerian', 'Nigériane'], ['Nigerien', 'Nigérienne'], ['North Korean', 'Nord-coréenne'], // i18n-skip
  ['North Macedonian', 'Macédonienne'], ['Norwegian', 'Norvégienne'], ['Omani', 'Omanaise'], ['Pakistani', 'Pakistanaise'], ['Palauan', 'Palaosienne'], // i18n-skip
  ['Palestinian', 'Palestinienne'], ['Panamanian', 'Panaméenne'], ['Papua New Guinean', 'Papouasienne'], ['Paraguayan', 'Paraguayenne'], ['Peruvian', 'Péruvienne'], // i18n-skip
  ['Polish', 'Polonaise'], ['Portuguese', 'Portugaise'], ['Qatari', 'Qatarienne'], ['Romanian', 'Roumaine'], ['Russian', 'Russe'], // i18n-skip
  ['Rwandan', 'Rwandaise'], ['Saint Lucian', 'Saint-lucienne'], ['Salvadoran', 'Salvadorienne'], ['Samoan', 'Samoane'], ['San Marinese', 'Saint-marinaise'], // i18n-skip
  ['Sao Tomean', 'Santoméenne'], ['Saudi', 'Saoudienne'], ['Senegalese', 'Sénégalaise'], ['Serbian', 'Serbe'], ['Seychellois', 'Seychelloise'], // i18n-skip
  ['Sierra Leonean', 'Sierra-léonaise'], ['Singaporean', 'Singapourienne'], ['Slovak', 'Slovaque'], ['Slovenian', 'Slovène'], ['Solomon Islander', 'Salomonaise'], // i18n-skip
  ['Somali', 'Somalienne'], ['South African', 'Sud-africaine'], ['South Korean', 'Sud-coréenne'], ['South Sudanese', 'Sud-soudanaise'], ['Spanish', 'Espagnole'], // i18n-skip
  ['Sri Lankan', 'Sri-lankaise'], ['Sudanese', 'Soudanaise'], ['Surinamese', 'Surinamaise'], ['Swedish', 'Suédoise'], ['Swiss', 'Suisse'], // i18n-skip
  ['Syrian', 'Syrienne'], ['Taiwanese', 'Taïwanaise'], ['Tajik', 'Tadjike'], ['Tanzanian', 'Tanzanienne'], ['Thai', 'Thaïlandaise'], // i18n-skip
  ['Timorese', 'Timoraise'], ['Togolese', 'Togolaise'], ['Tongan', 'Tongienne'], ['Trinidadian', 'Trinidadienne'], ['Tunisian', 'Tunisienne'], // i18n-skip
  ['Turkish', 'Turque'], ['Turkmen', 'Turkmène'], ['Tuvaluan', 'Tuvaluane'], ['Ugandan', 'Ougandaise'], ['Ukrainian', 'Ukrainienne'], // i18n-skip
  ['Uruguayan', 'Uruguayenne'], ['Uzbek', 'Ouzbèke'], ['Vanuatuan', 'Vanuatuane'], ['Venezuelan', 'Vénézuélienne'], ['Vietnamese', 'Vietnamienne'], // i18n-skip
  ['Yemeni', 'Yéménite'], ['Zambian', 'Zambienne'], ['Zimbabwean', 'Zimbabwéenne'], // i18n-skip
];

const FR = new Map(NATIONALITIES);
/** A stored nationality in the app's language; one added by hand is shown as it was typed. */
export const nationalityName = (v: string) => (getLang() === 'fr' ? FR.get(v) ?? v : v);
/** Folds accents and case, so "algerienne" finds "Algérienne". */
export const fold = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
/** Every nationality to pick from, by name in the app's language: the list plus those already typed on tenants. */
export function nationalityOptions(typed: (string | undefined)[]) {
  const known = new Set(NATIONALITIES.map(n => n[0])), extra = [...new Set(typed.filter((v): v is string => !!v && !known.has(v)))];
  return [...NATIONALITIES.map(n => n[0]), ...extra].map(v => ({ v, l: nationalityName(v) })).sort((a, b) => a.l.localeCompare(b.l, locale()));
}
