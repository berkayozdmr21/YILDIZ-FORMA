// Tamamen uydurma oyuncu adları için ülkeye göre ad ve soyad havuzu.
const POOLS = {
  ENG: ['Oliver Jack Harry Callum Mason Reece Tyler Kieran Jordan Ashton', 'Harwell Brookes Ashford Pennington Colwyn Redmayne Thornley Marsden Whitlock Ellwood'],
  ESP: ['Álvaro Iker Pablo Hugo Marcos Sergio Unai Adrián Rubén Nico', 'Ferrán Ocaña Bellido Arranz Quiroga Maceira Solana Peralta Ibarra Lozano'],
  GER: ['Jonas Lukas Felix Niklas Moritz Tim Fabian Jannik Leon Erik', 'Hartwig Steinbach Kessler Albrecht Vogler Brandner Ostermann Reuter Falk Lindner'],
  ITA: ['Matteo Lorenzo Davide Federico Simone Andrea Nicolò Riccardo Tommaso Luca', 'Bellandi Ferraro Montesi Rinaldi Sartori Valenti Orsini Caputo Marchetti Gallo'],
  FRA: ['Hugo Théo Enzo Mathis Kylian Rayan Antoine Yanis Lucas Maxime', 'Delorme Vasseur Lacroix Marchand Perrin Gauthier Morel Fabre Renard Chevalier'],
  TUR: ['Emre Arda Kerem Yusuf Berk Mert Kaan Barış Umut Efe', 'Yılmaz Demirtaş Aksoy Karaca Erdem Tunç Bozkurt Özkan Şahin Korkmaz'],
};

export function randomName(country, rng = Math.random) {
  const [first, last] = POOLS[country] || POOLS.ENG;
  const pick = s => { const a = s.split(' '); return a[Math.floor(rng() * a.length)]; };
  return `${pick(first)} ${pick(last)}`;
}
