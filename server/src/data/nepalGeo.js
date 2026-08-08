// Province -> district -> representative municipalities.
// Trimmed to serviceable corridors for the MVP; full 753-unit dataset loads
// into the GeoNepal table before launch.
module.exports = {
  'Bagmati': {
    'Kathmandu': ['Kathmandu Metropolitan City', 'Kirtipur', 'Tokha', 'Budhanilkantha', 'Chandragiri'],
    'Lalitpur': ['Lalitpur Metropolitan City', 'Godawari', 'Mahalaxmi'],
    'Bhaktapur': ['Bhaktapur', 'Madhyapur Thimi', 'Suryabinayak', 'Changunarayan'],
    'Chitwan': ['Bharatpur Metropolitan City', 'Ratnanagar', 'Kalika'],
    'Makwanpur': ['Hetauda Sub-Metropolitan City', 'Thaha'],
  },
  'Gandaki': {
    'Kaski': ['Pokhara Metropolitan City', 'Annapurna', 'Machhapuchchhre'],
    'Tanahun': ['Bhanu', 'Byas', 'Shuklagandaki'],
    'Gorkha': ['Gorkha', 'Palungtar'],
  },
  'Lumbini': {
    'Rupandehi': ['Butwal Sub-Metropolitan City', 'Siddharthanagar', 'Tilottama', 'Devdaha'],
    'Kapilvastu': ['Kapilvastu', 'Banganga', 'Shivaraj'],
    'Dang': ['Ghorahi Sub-Metropolitan City', 'Tulsipur Sub-Metropolitan City'],
  },
  'Madhesh': {
    'Parsa': ['Birgunj Metropolitan City', 'Pokhariya', 'Bahudarmai'],
    'Bara': ['Kalaiya Sub-Metropolitan City', 'Jitpur Simara Sub-Metropolitan City'],
    'Dhanusha': ['Janakpur Sub-Metropolitan City', 'Chhireshwarnath'],
  },
  'Koshi': {
    'Morang': ['Biratnagar Metropolitan City', 'Belbari', 'Urlabari'],
    'Sunsari': ['Itahari Sub-Metropolitan City', 'Dharan Sub-Metropolitan City', 'Inaruwa'],
    'Jhapa': ['Damak', 'Birtamod', 'Mechinagar'],
  },
  'Karnali': {
    'Surkhet': ['Birendranagar', 'Bheriganga'],
    'Dailekh': ['Narayan', 'Dullu'],
  },
  'Sudurpashchim': {
    'Kailali': ['Dhangadhi Sub-Metropolitan City', 'Tikapur', 'Ghodaghodi'],
    'Kanchanpur': ['Bhimdatta', 'Punarbas'],
  },
};
