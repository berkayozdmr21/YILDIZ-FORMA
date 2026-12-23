// Takım adları bilerek gerçek adlar değildir (şehir / semt çağrışımı). Logo kullanılmaz.
// Satır biçimi: Ad | ana renk | ikinci renk | forma deseni | güç (40-92)
// Desen: d düz, s dikey çizgili, h yatay çizgili, y yarım, k kollar farklı, c çapraz şerit, b göğüs bandı
// Takım listeleri 2026-27 sezonuna göredir.

const L = (id, country, tier, name, text) => ({
  id, country, tier, name,
  teams: text.trim().split('\n').map((line, i) => {
    const [n, c1, c2, pattern, str] = line.split('|').map(s => s.trim());
    return { id: `${id}-${i}`, name: n, c1: '#' + c1, c2: '#' + c2, pattern, str: Number(str) };
  }),
});

export const COUNTRIES = {
  ENG: { name: 'İngiltere', wage: 1.6 },
  ESP: { name: 'İspanya', wage: 1.25 },
  GER: { name: 'Almanya', wage: 1.2 },
  ITA: { name: 'İtalya', wage: 1.15 },
  FRA: { name: 'Fransa', wage: 1.0 },
  TUR: { name: 'Türkiye', wage: 0.85 },
};

export const LEAGUES = [
  L('eng1', 'ENG', 1, 'İngiltere Premier Lig', `
Londra Topçu|EF0107|FFFFFF|k|90
Aston Aslanları|670E36|95BFE5|k|82
Bournemouth Kirazları|DA291C|111111|s|77
Batı Londra Arıları|E30613|FFFFFF|s|75
Brighton Martıları|0057B8|FFFFFF|s|78
Londra Mavileri|034694|FFFFFF|d|85
Coventry Gök Mavi|59CBE8|FFFFFF|d|69
Güney Londra Kartalları|1B458F|C4122E|s|76
Mersey Mavileri|003399|FFFFFF|d|76
Thames Beyazları|FFFFFF|111111|d|74
Hull Kaplanları|F5A12D|111111|s|68
Ipswich Mavi|0044A9|FFFFFF|k|70
Yorkshire Beyazları|FFFFFF|1D428A|d|73
Mersey Kırmızıları|C8102E|FFFFFF|d|89
Manchester Mavi|6CABDD|FFFFFF|d|90
Manchester Kırmızı|DA291C|FFFFFF|d|83
Tyne Siyah-Beyaz|111111|FFFFFF|s|82
Nottingham Ormanı|DD0000|FFFFFF|d|76
Wearside Çizgilileri|EB172B|FFFFFF|s|73
Kuzey Londra Beyaz|FFFFFF|132257|d|81`),
  L('eng2', 'ENG', 2, 'İngiltere Championship', `
Birmingham Mavi|0033A0|FFFFFF|d|67
Blackburn Mavi-Beyaz|009EE0|FFFFFF|y|63
Bolton Beyaz|FFFFFF|263C7E|d|61
Bristol Kırmızı|E21A23|FFFFFF|d|65
Burnley Bordo|6C1D45|99D6EA|k|70
Cardiff Mavi Kuşlar|0070B5|FFFFFF|d|62
Charlton Vadisi|D4021D|FFFFFF|d|62
Derby Beyaz|FFFFFF|111111|d|63
Lincoln Kırmızı|D91A21|FFFFFF|s|59
Teesside Kırmızı|E11B22|FFFFFF|b|69
Millwall Lacivert|001E4D|FFFFFF|d|66
Norwich Kanaryaları|FFF200|00A650|d|66
Portsmouth Mavi|001489|FFFFFF|d|61
Preston Beyaz|FFFFFF|0E1B42|d|62
Batı Londra Halkaları|1D5BA4|FFFFFF|h|63
Sheffield Kırmızı|EE2737|FFFFFF|s|69
Southampton Azizleri|D71920|FFFFFF|s|70
Stoke Çömlekçileri|E03A3E|FFFFFF|s|64
Swansea Kuğuları|FFFFFF|111111|d|63
Watford Sarı|FBEE23|11210C|d|64
West Brom Lacivert|122F67|FFFFFF|s|65
Doğu Londra Çekiçleri|7A263A|1BB1E7|k|73
Wolverhampton Kurtları|FDB913|231F20|d|72
Wrexham Ejderleri|D71A28|FFFFFF|d|66`),
  L('esp1', 'ESP', 1, 'İspanya 1. Lig', `
Vitoria Mavi-Beyaz|0761AF|FFFFFF|s|72
Bilbao Aslanları|EE2523|FFFFFF|s|81
Madrid Kırmızı-Beyaz|CB3524|FFFFFF|s|85
Barselona Bordo-Mavi|A50044|004D98|s|90
Vigo Gök Mavi|8AC3EE|FFFFFF|d|75
Coruña Mavi-Beyaz|0055A4|FFFFFF|s|69
Elche Yeşil Şerit|FFFFFF|05642C|b|70
Barselona Mavi-Beyaz|007FC8|FFFFFF|s|73
Getafe Mavisi|005999|FFFFFF|d|72
Levante Sahilleri|B4053F|005CA5|s|70
Málaga Gök Mavi|55B1E0|FFFFFF|s|68
Pamplona Kırmızı|D91A21|0A346F|d|74
Santander Yeşil-Beyaz|FFFFFF|009A44|d|68
Vallecas Şimşeği|FFFFFF|E53027|c|74
Sevilla Yeşil-Beyaz|00954C|FFFFFF|s|80
Madrid Beyazları|FFFFFF|FEBE10|d|91
San Sebastián Mavi|0067B1|FFFFFF|s|77
Sevilla Beyaz-Kırmızı|FFFFFF|D4001F|d|76
Valensiya Yarasaları|FFFFFF|111111|d|75
Villarreal Sarıları|FFE667|005187|d|81`),
  L('esp2', 'ESP', 2, 'İspanya 2. Lig', `
Albacete Beyaz|FFFFFF|E30613|d|59
Almería Kırmızı-Beyaz|E30613|FFFFFF|s|66
Andorra Dağlıları|1C3F94|FFD100|d|59
Burgos Beyaz-Siyah|FFFFFF|111111|d|60
Cádiz Sarısı|FFE500|0045A8|d|63
Castellón Siyah-Beyaz|111111|FFFFFF|s|61
Vigo Fortuna|8AC3EE|FFFFFF|d|55
Ceuta Beyazları|FFFFFF|111111|d|57
Córdoba Yeşil-Beyaz|00874B|FFFFFF|s|59
Eibar Mavi-Bordo|004C99|B4053F|s|63
Elda Mavi-Kırmızı|0A3D91|B0102F|s|55
Girona Kırmızı-Beyaz|E4002B|FFFFFF|s|70
Granada Halkaları|C8102E|FFFFFF|h|63
Las Palmas Sarısı|FFE400|005BAA|d|66
Leganés Mavi-Beyaz|FFFFFF|0A4DA2|s|65
Mallorca Kızılları|E20613|111111|d|69
Oviedo Mavisi|0046AD|FFFFFF|d|67
San Sebastián B|0067B1|FFFFFF|s|57
Sabadell Damalı|0055A4|FFFFFF|y|54
Gijón Kırmızı-Beyaz|E30613|FFFFFF|s|63
Tenerife Beyaz-Mavi|FFFFFF|0053A0|d|59
Valladolid Mor-Beyaz|5B2A86|FFFFFF|s|64`),
  L('ger1', 'GER', 1, 'Almanya 1. Lig', `
Augsburg Beyaz|FFFFFF|BA3733|d|73
Berlin Demir Kırmızı|EB1923|FFFFFF|d|74
Bremen Yeşil-Beyaz|1D9053|FFFFFF|d|74
Dortmund Sarı-Siyah|FDE100|111111|d|84
Elversberg Beyaz|FFFFFF|111111|d|67
Frankfurt Kartalları|111111|E1000F|s|80
Freiburg Kırmızı|E2001A|FFFFFF|d|77
Hamburg Beyazları|FFFFFF|0A3F86|d|73
Hoffenheim Mavisi|1961B5|FFFFFF|d|76
Köln Tekeleri|FFFFFF|ED1C24|d|72
Leipzig Boğaları|FFFFFF|DD0741|d|82
Leverkusen Kırmızı-Siyah|E32221|111111|d|83
Mainz Kırmızı|C3141E|FFFFFF|d|75
Mönchengladbach Tayları|FFFFFF|111111|b|74
Münih Kırmızıları|DC052D|FFFFFF|d|91
Paderborn Mavi-Siyah|005CA9|111111|d|67
Gelsenkirchen Mavileri|004D9D|FFFFFF|d|72
Stuttgart Beyaz-Kırmızı|FFFFFF|E32219|b|80`),
  L('ger2', 'GER', 2, 'Almanya 2. Lig', `
Berlin Mavi-Beyaz|005CA9|FFFFFF|s|67
Bielefeld Mavisi|00497E|FFFFFF|d|62
Bochum Mavisi|005CA9|FFFFFF|d|65
Braunschweig Sarı-Mavi|FFCC00|003A70|d|59
Cottbus Kırmızı|E2001A|FFFFFF|d|59
Darmstadt Mavi|004E9E|FFFFFF|d|63
Dresden Sarı-Siyah|FFD100|111111|d|62
Fürth Yeşil-Beyaz|FFFFFF|009932|h|59
Hannover Kırmızı|C8102E|111111|d|66
Heidenheim Kırmızı-Mavi|E2001A|003B79|d|67
Kaiserslautern Kızılları|E30613|FFFFFF|d|64
Karlsruhe Mavi|0059A7|FFFFFF|d|62
Kiel Leylekleri|005BA9|E30613|d|64
Magdeburg Mavi|004B9B|FFFFFF|d|61
Nürnberg Bordo|A5002E|FFFFFF|d|63
Osnabrück Mor-Beyaz|4B2182|FFFFFF|d|57
Hamburg Korsanları|53321C|FFFFFF|d|68
Wolfsburg Yeşilleri|65B32E|FFFFFF|d|73`),
  L('ita1', 'ITA', 1, 'İtalya Serie A', `
Bergamo Siyah-Mavi|1E71B8|111111|s|81
Bologna Kırmızı-Lacivert|A21C26|1A2F48|s|78
Cagliari Adalıları|B01028|002350|y|70
Como Mavisi|004C99|FFFFFF|d|78
Floransa Morları|482E92|FFFFFF|d|78
Frosinone Sarı-Mavi|FFDD00|0047AB|d|67
Cenova Kırmızı-Lacivert|AD1919|002B49|y|72
Milano Mavi-Siyah|010E80|111111|s|88
Torino Siyah-Beyaz|111111|FFFFFF|s|84
Roma Gök Mavi|87D8F7|FFFFFF|d|77
Lecce Sarı-Kırmızı|FFED00|D9001B|s|69
Milano Kırmızı-Siyah|FB090B|111111|s|84
Monza Kırmızıları|E4002B|FFFFFF|b|68
Napoli Mavileri|12A0D7|FFFFFF|d|85
Parma Haçlıları|FFFFFF|111111|c|71
Roma Bordo-Sarı|8E1F2F|F0BC42|d|83
Sassuolo Yeşil-Siyah|00A752|111111|s|72
Torino Bordo|8A1E03|FFFFFF|d|73
Udine Siyah-Beyaz|111111|FFFFFF|s|72
Venedik Siyah-Turuncu|111111|F47B20|d|68`),
  L('ita2', 'ITA', 2, 'İtalya Serie B', `
Arezzo Bordo|8B1A32|FFFFFF|d|54
Ascoli Siyah-Beyaz|111111|FFFFFF|d|56
Avellino Yeşil|00874B|FFFFFF|d|58
Benevento Sarı-Kırmızı|FFDD00|D50032|s|57
Carrara Sarı-Mavi|FFD100|0057B8|d|57
Catanzaro Sarı-Kırmızı|FFD100|C8102E|s|61
Cesena Beyaz-Siyah|FFFFFF|111111|d|61
Cremona Gri-Kırmızı|9E1B32|8C8C8C|s|67
Empoli Mavisi|0A5CB8|FFFFFF|d|64
Verona Lacivert-Sarı|00236A|FFD100|d|67
Stabia Arıları|FFD100|0047AB|s|59
Mantova Beyaz-Kırmızı|FFFFFF|D2122E|d|56
Modena Sarı-Lacivert|FFD100|002F6C|d|62
Padova Beyaz-Kırmızı|FFFFFF|D2122E|d|57
Palermo Pembeleri|F4A6C0|111111|d|67
Pisa Lacivert-Siyah|0B3A82|111111|s|66
Cenova Halkalı|004B93|FFFFFF|b|63
Güney Tirol Beyaz|FFFFFF|C8102E|d|56
Vicenza Beyaz-Kırmızı|FFFFFF|D2122E|s|57
Entella Gök Mavi|9BD3F5|FFFFFF|s|53`),
  L('fra1', 'FRA', 1, 'Fransa 1. Lig', `
Paris Lacivert-Kırmızı|004170|DA291C|b|91
Marsilya Gök-Beyaz|FFFFFF|2FAEE0|d|82
Paris Yakası|0A1F5C|8FC3EA|d|72
Lyon Aslanları|FFFFFF|DA0812|b|79
Monako Prensleri|E63031|FFFFFF|c|81
Rennes Kırmızı-Siyah|E13327|111111|d|76
Lille Kızılları|E01E13|20325F|d|79
Lorient Turuncusu|F58220|111111|d|69
Brest Kırmızı|E30613|FFFFFF|d|72
Lens Kan-Altın|EC1C24|FFF200|s|77
Nice Kırmızı-Siyah|D2122E|111111|s|74
Toulouse Morları|5C2D91|FFFFFF|d|72
Le Mans Kırmızı-Sarı|D2122E|FFD100|d|65
Troyes Mavisi|0055A4|FFFFFF|d|67
Strasbourg Mavisi|009FE3|FFFFFF|d|77
Auxerre Beyaz-Mavi|FFFFFF|004A99|d|69
Angers Siyah-Beyaz|111111|FFFFFF|s|68
Le Havre Gök-Lacivert|79C0E8|0A1F44|y|68`),
  L('fra2', 'FRA', 2, 'Fransa 2. Lig', `
Annecy Kırmızı|D2122E|FFFFFF|d|57
Boulogne Kırmızı-Siyah|D2122E|111111|d|54
Clermont Bordo|A50034|0A2240|d|57
Dijon Kırmızı|D2122E|FFFFFF|d|57
Dunkerque Mavi|0055A4|FFFFFF|d|59
Grenoble Mavi|0055A4|FFFFFF|d|58
Guingamp Kırmızı-Siyah|E30613|111111|s|60
Laval Turuncu|F36F21|111111|d|55
Metz Bordo|6E1C2E|FFFFFF|d|65
Montpellier Lacivert-Turuncu|0E2A56|F26522|d|65
Nancy Beyaz-Kırmızı|FFFFFF|D2122E|d|56
Nantes Kanaryaları|FCD405|00843D|d|68
Pau Sarı-Mavi|FFE000|003DA5|d|55
Paris Kızıl Yıldız|00704A|FFFFFF|d|60
Reims Kırmızı-Beyaz|E2001A|FFFFFF|k|66
Rodez Kırmızı-Sarı|D2122E|FFD100|d|56
Saint-Étienne Yeşilleri|00A24B|FFFFFF|d|68
Sochaux Sarı-Lacivert|FFD100|002F87|d|56`),
  L('tur1', 'TUR', 1, 'Türkiye Süper Lig', `
Alanya Turuncu-Yeşil|F58220|00843D|d|66
Diyarbakır Yeşil-Kırmızı|00843D|D2122E|d|64
İstanbul Turuncu-Lacivert|F05A22|0B2B50|d|72
Boğaz Kartalları|FFFFFF|111111|s|79
Çorum Kırmızı-Siyah|D2122E|111111|d|60
Erzurum Mavi-Beyaz|0055A4|FFFFFF|d|60
Eyüp Mor-Sarı|8E4FA8|FFD100|d|62
Kadıköy Kanaryaları|0A1F5C|FFED00|s|83
Boğaz Aslanları|FDB912|A90432|y|84
Antep Kırmızı-Siyah|D2122E|111111|d|64
Ankara Kırmızı-Siyah|D2122E|111111|s|62
İzmir Sarı-Kırmızı|FFD100|D2122E|s|68
Kasımpaşa Lacivertleri|0A1F5C|FFFFFF|d|65
İzmit Yeşil-Siyah|00843D|111111|s|65
Konya Yeşil-Beyaz|00843D|FFFFFF|d|66
Rize Yeşil-Mavi|00843D|0055A4|s|65
Samsun Kırmızı-Beyaz|D2122E|FFFFFF|d|71
Trabzon Fırtınası|7B1133|56A5D9|s|77`),
  L('tur2', 'TUR', 2, 'Türkiye 1. Lig', `
Antalya Kırmızı-Beyaz|D2122E|FFFFFF|d|62
Bandırma Bordo|7B1133|FFFFFF|d|55
Batman Kırmızı-Beyaz|D2122E|FFFFFF|d|51
Bodrum Yeşil-Beyaz|00843D|FFFFFF|d|58
Bolu Kırmızı-Beyaz|D2122E|FFFFFF|s|55
Bursa Timsahları|00843D|FFFFFF|y|59
Esenler Yeşil-Sarı|00843D|FFD100|d|56
Karagümrük Kırmızı-Siyah|D2122E|111111|d|60
Iğdır Yeşil-Beyaz|00843D|FFFFFF|s|54
İstanbul Sarı-Siyah|FFD100|111111|s|55
Kayseri Sarı-Kırmızı|FFD100|D2122E|y|61
Keçiören Mor-Beyaz|6A2C91|FFFFFF|d|54
Manisa Siyah-Beyaz|111111|FFFFFF|d|54
Mardin 1969 Spor|7B1133|FFD100|d|50
Muğla Yeşil-Beyaz|00843D|FFFFFF|d|50
Pendik Kırmızı-Beyaz|D2122E|FFFFFF|d|56
Sarıyer Lacivert-Beyaz|0A2240|FFFFFF|d|53
Sivas Kırmızı-Beyaz|D2122E|FFFFFF|d|58
Ümraniye Kırmızı-Beyaz|D2122E|FFFFFF|s|54
Van Kırmızı-Siyah|D2122E|111111|s|53`),
];

export const TEAMS = new Map();
for (const lg of LEAGUES) for (const t of lg.teams) { t.leagueId = lg.id; TEAMS.set(t.id, t); }
