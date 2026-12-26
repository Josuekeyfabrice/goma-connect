// Catalogue de secours quand la cle TMDB n'est pas disponible.
// Les identifiants TMDB servent au lecteur autoembed.
export interface CatalogItem { id: number; title?: string; name?: string; poster_path: string; vote_average: number; }

export const FALLBACK_MOVIES: CatalogItem[] = [
  {
    "id": 37165,
    "title": "The Truman Show",
    "poster_path": "/vuza0WqY239yBXOadKlGwJsZJFE.jpg",
    "vote_average": 8.2
  },
  {
    "id": 1400837,
    "title": "Other Mommy",
    "poster_path": "/fGRNCssTRrhYZxNzykGGCoMsAVq.jpg",
    "vote_average": 6.3
  },
  {
    "id": 402431,
    "title": "Wicked",
    "poster_path": "/xDGbZ0JJ3mYaGKy4Nzd9Kph6M9L.jpg",
    "vote_average": 6.9
  },
  {
    "id": 168259,
    "title": "Furious 7",
    "poster_path": "/wurKlC3VKUgcfsn0K51MJYEleS2.jpg",
    "vote_average": 7.2
  },
  {
    "id": 385687,
    "title": "Fast X",
    "poster_path": "/fiVW06jE7z9YnO4trhaMEdclSiC.jpg",
    "vote_average": 7
  },
  {
    "id": 385128,
    "title": "F9",
    "poster_path": "/deEmLILTPejEb6OGsXRJ5MCvyDW.jpg",
    "vote_average": 7
  },
  {
    "id": 337339,
    "title": "The Fate of the Furious",
    "poster_path": "/dImWM7GJqryWJO9LHa3XQ8DD5NH.jpg",
    "vote_average": 6.8
  },
  {
    "id": 10528,
    "title": "Sherlock Holmes",
    "poster_path": "/momkKuWburNTqKBF6ez7rvhYVhE.jpg",
    "vote_average": 7.2
  },
  {
    "id": 1368166,
    "title": "The Housemaid",
    "poster_path": "/cWsBscZzwu5brg9YjNkGewRUvJX.jpg",
    "vote_average": 7.2
  },
  {
    "id": 242,
    "title": "The Godfather Part III",
    "poster_path": "/lm3pQ2QoQ16pextRsmnUbG2onES.jpg",
    "vote_average": 7.4
  },
  {
    "id": 240,
    "title": "The Godfather Part II",
    "poster_path": "/8a1lJs7mFyGhGhZZDT1azJUoQiZ.jpg",
    "vote_average": 8.6
  },
  {
    "id": 524,
    "title": "Casino",
    "poster_path": "/gziIkUSnYuj9ChCi8qOu2ZunpSC.jpg",
    "vote_average": 8
  },
  {
    "id": 1316092,
    "title": "“Wuthering Heights”",
    "poster_path": "/ywRO5dyE8RyyXJd6cvd69jLZeic.jpg",
    "vote_average": 6.6
  },
  {
    "id": 1087192,
    "title": "How to Train Your Dragon",
    "poster_path": "/53dsJ3oEnBhTBVMigWJ9tkA5bzJ.jpg",
    "vote_average": 7.9
  },
  {
    "id": 578,
    "title": "Jaws",
    "poster_path": "/lxM6kqilAdpdhqUl2biYp5frUxE.jpg",
    "vote_average": 7.7
  },
  {
    "id": 872,
    "title": "Singin' in the Rain",
    "poster_path": "/zjrpWniKbzu0zFR5sUI1Ptdfl9y.jpg",
    "vote_average": 8.1
  },
  {
    "id": 857,
    "title": "Saving Private Ryan",
    "poster_path": "/uqx37cS8cpHg8U35f9U5IBlrCV3.jpg",
    "vote_average": 8.2
  },
  {
    "id": 289,
    "title": "Casablanca",
    "poster_path": "/lGCEKlJo2CnWydQj7aamY7s1S7Q.jpg",
    "vote_average": 8.1
  },
  {
    "id": 447273,
    "title": "Snow White",
    "poster_path": "/oLxWocqheC8XbXbxqJ3x422j9PW.jpg",
    "vote_average": 4.2
  },
  {
    "id": 1315772,
    "title": "Minions & Monsters",
    "poster_path": "/4LwvU9SZc8QQzW1X1FAPhNbXnEU.jpg",
    "vote_average": 7.5
  },
  {
    "id": 438148,
    "title": "Minions: The Rise of Gru",
    "poster_path": "/4dBDk1LPdvdhcZdjQBmdXwiVKUA.jpg",
    "vote_average": 7.3
  },
  {
    "id": 519182,
    "title": "Despicable Me 4",
    "poster_path": "/wWba3TaojhK7NdycRhoQpsG0FaH.jpg",
    "vote_average": 7
  },
  {
    "id": 1400336,
    "title": "Focker-in-Law",
    "poster_path": "/bZhYdECsSuCrmbfYhKAc2bgsNz.jpg",
    "vote_average": 0
  },
  {
    "id": 769,
    "title": "GoodFellas",
    "poster_path": "/9OkCLM73MIU2CrKZbqiT8Ln1wY2.jpg",
    "vote_average": 8.5
  },
  {
    "id": 787,
    "title": "Mr. & Mrs. Smith",
    "poster_path": "/kjD700RtyhveN3ZbOnSvUSne0Qj.jpg",
    "vote_average": 6.7
  },
  {
    "id": 1273221,
    "title": "Scary Movie",
    "poster_path": "/znHT8peERZRWG1ME3r0Db0EV8k8.jpg",
    "vote_average": 6.3
  },
  {
    "id": 936075,
    "title": "Michael",
    "poster_path": "/dueFqKLvjftnELZaGYwY7xinfaI.jpg",
    "vote_average": 8.6
  },
  {
    "id": 550,
    "title": "Fight Club",
    "poster_path": "/jSziioSwPVrOy9Yow3XhWIBDjq1.jpg",
    "vote_average": 8.4
  },
  {
    "id": 1038392,
    "title": "The Conjuring: Last Rites",
    "poster_path": "/umvkcIb0XAk486TEmx1V5aVzhbm.jpg",
    "vote_average": 6.9
  },
  {
    "id": 522627,
    "title": "The Gentlemen",
    "poster_path": "/jtrhTYB7xSrJxR1vusu99nvnZ1g.jpg",
    "vote_average": 7.7
  },
  {
    "id": 1379486,
    "title": "Victorian Psycho",
    "poster_path": "/9LHVZevgdsdbjJdkFr6bk9EwX7q.jpg",
    "vote_average": 5
  },
  {
    "id": 1567605,
    "title": "Ebenezer",
    "poster_path": "/6H2N59jJW1hZEzn2ZdrMvJw5vNI.jpg",
    "vote_average": 7.9
  },
  {
    "id": 615656,
    "title": "Meg 2: The Trench",
    "poster_path": "/4m1Au3YkjqsxF8iwQy0fPYSxE0h.jpg",
    "vote_average": 6.3
  },
  {
    "id": 27205,
    "title": "Inception",
    "poster_path": "/xlaY2zyzMfkhk0HSC5VUwzoZPU1.jpg",
    "vote_average": 8.4
  },
  {
    "id": 466272,
    "title": "Once Upon a Time in... Hollywood",
    "poster_path": "/8j58iEBw9pOXFD2L0nt0ZXeHviB.jpg",
    "vote_average": 7.4
  },
  {
    "id": 4232,
    "title": "Scream",
    "poster_path": "/lr9ZIrmuwVmZhpZuTCW8D9g0ZJe.jpg",
    "vote_average": 7.4
  },
  {
    "id": 4233,
    "title": "Scream 2",
    "poster_path": "/dORlVasiaDkJXTqt9bdH7nFNs6C.jpg",
    "vote_average": 6.5
  },
  {
    "id": 4234,
    "title": "Scream 3",
    "poster_path": "/iFrDIex06Jpgs3dTI8vXlVB1jd.jpg",
    "vote_average": 6
  },
  {
    "id": 41446,
    "title": "Scream 4",
    "poster_path": "/3cf8p2qw9qnsaaFWc64AG6U05eT.jpg",
    "vote_average": 6.5
  },
  {
    "id": 646385,
    "title": "Scream",
    "poster_path": "/nD4M4Bx457ryLuKYpxFwQ2IBJ5w.jpg",
    "vote_average": 6.7
  },
  {
    "id": 934433,
    "title": "Scream VI",
    "poster_path": "/wDWwtvkRRlgTiUr6TyLSMX8FCuZ.jpg",
    "vote_average": 6.9
  },
  {
    "id": 1159559,
    "title": "Scream 7",
    "poster_path": "/jjyuk0edLiW8vOSnlfwWCCLpbh5.jpg",
    "vote_average": 6.2
  },
  {
    "id": 1505252,
    "title": "Final Destination 7",
    "poster_path": "/svpS0J2wEhqMxZUNzyLAvK9owRQ.jpg",
    "vote_average": 0
  },
  {
    "id": 122,
    "title": "The Lord of the Rings: The Return of the King",
    "poster_path": "/rCzpDGLbOoPwLjy3OAm5NUPOTrC.jpg",
    "vote_average": 8.5
  },
  {
    "id": 121,
    "title": "The Lord of the Rings: The Two Towers",
    "poster_path": "/5VTN0pR8gcqV3EPUHHfMGnJYN9L.jpg",
    "vote_average": 8.4
  },
  {
    "id": 423,
    "title": "The Pianist",
    "poster_path": "/2hFvxCCWrTmCYwfy7yum0GKRi3Y.jpg",
    "vote_average": 8.4
  },
  {
    "id": 419704,
    "title": "Ad Astra",
    "poster_path": "/xBHvZcjRiWyobQ9kxBhO6B2dtRI.jpg",
    "vote_average": 6
  },
  {
    "id": 338762,
    "title": "Bloodshot",
    "poster_path": "/8WUVHemHFH2ZIP6NWkwlHWsyrEL.jpg",
    "vote_average": 7
  },
  {
    "id": 454626,
    "title": "Sonic the Hedgehog",
    "poster_path": "/aQvJ5WPzZgYVDrxLX4R6cLJCEaQ.jpg",
    "vote_average": 7.5
  },
  {
    "id": 38700,
    "title": "Bad Boys for Life",
    "poster_path": "/y95lQLnuNKdPAzw9F9Ab8kJ80c3.jpg",
    "vote_average": 7.2
  },
  {
    "id": 385103,
    "title": "Scoob!",
    "poster_path": "/jHo2M1OiH9Re33jYtUQdfzPeUkx.jpg",
    "vote_average": 8
  },
  {
    "id": 475557,
    "title": "Joker",
    "poster_path": "/udDclJoHjfjb8Ekgsd4FDteOkCU.jpg",
    "vote_average": 8.2
  },
  {
    "id": 576156,
    "title": "The Lovebirds",
    "poster_path": "/5jdLnvALCpK1NkeQU1z4YvOe2dZ.jpg",
    "vote_average": 6.4
  },
  {
    "id": 495764,
    "title": "Birds of Prey (and the Fantabulous Emancipation of One Harley Quinn)",
    "poster_path": "/h4VB6m0RwcicVEZvzftYZyKXs6K.jpg",
    "vote_average": 7.2
  },
  {
    "id": 530915,
    "title": "1917",
    "poster_path": "/iZf0KyrE25z1sage4SYFLCCrMi9.jpg",
    "vote_average": 7.9
  },
  {
    "id": 920,
    "title": "Cars",
    "poster_path": "/qa6HCwP4Z15l3hpsASz3auugEW6.jpg",
    "vote_average": 6.8
  },
  {
    "id": 686245,
    "title": "Survive the Night",
    "poster_path": "/niyXFhGIk4W2WTcX2Eod8vx2Mfe.jpg",
    "vote_average": 5.7
  },
  {
    "id": 496243,
    "title": "Parasite",
    "poster_path": "/7IiTTgloJzvGI1TAYymCfbfl3vT.jpg",
    "vote_average": 8.5
  },
  {
    "id": 545609,
    "title": "Extraction",
    "poster_path": "/wlfDxbGEsW58vGhFljKkcR5IxDj.jpg",
    "vote_average": 7.5
  },
  {
    "id": 330457,
    "title": "Frozen II",
    "poster_path": "/pjeMs3yqRmFL3giJy4PMXWZTTPa.jpg",
    "vote_average": 7.2
  },
  {
    "id": 508439,
    "title": "Onward",
    "poster_path": "/f4aul3FyD3jv3v4bul1IrkWZvzq.jpg",
    "vote_average": 7.9
  },
  {
    "id": 420817,
    "title": "Aladdin",
    "poster_path": "/3iYQTLGoy7QnjcUYRJy4YrAgGvp.jpg",
    "vote_average": 7.1
  },
  {
    "id": 181812,
    "title": "Star Wars: The Rise of Skywalker",
    "poster_path": "/db32LaOibwEliAmSL2jjDF6oDdj.jpg",
    "vote_average": 6.5
  },
  {
    "id": 443791,
    "title": "Underwater",
    "poster_path": "/gzlbb3yeVISpQ3REd3Ga1scWGTU.jpg",
    "vote_average": 6.3
  },
  {
    "id": 210577,
    "title": "Gone Girl",
    "poster_path": "/tQf4DUygWo64AOuqgk4jEDCE3Ws.jpg",
    "vote_average": 7.9
  },
  {
    "id": 568160,
    "title": "Weathering with You",
    "poster_path": "/qgrk7r1fV4IjuoeiGS5HOhXNdLJ.jpg",
    "vote_average": 7.9
  }
];

export const FALLBACK_SERIES: CatalogItem[] = [
  {
    "id": 1396,
    "name": "Breaking Bad",
    "poster_path": "/anFx9aTOOYqgS3v7x3R84Kz67ly.jpg",
    "vote_average": 9
  },
  {
    "id": 4087,
    "name": "The X-Files",
    "poster_path": "/rcBx0p8h51LHceyhquYMxbspJQu.jpg",
    "vote_average": 8.4
  },
  {
    "id": 5920,
    "name": "The Mentalist",
    "poster_path": "/acYXu4KaDj1NIkMgObnhe4C4a0T.jpg",
    "vote_average": 8.4
  },
  {
    "id": 46896,
    "name": "The Originals",
    "poster_path": "/keJOhJXGiLL54EW6QocbyvQGquA.jpg",
    "vote_average": 8.6
  },
  {
    "id": 79460,
    "name": "Legacies",
    "poster_path": "/qTZIgXrBKURBK1KrsT7fe3qwtl9.jpg",
    "vote_average": 8.4
  },
  {
    "id": 39483,
    "name": "Major Crimes",
    "poster_path": "/fZ502JXujnxVtprmigTO2jA205P.jpg",
    "vote_average": 7.4
  },
  {
    "id": 71446,
    "name": "Money Heist",
    "poster_path": "/reEMJA1uzscCbkpeRJeTT2bjqUp.jpg",
    "vote_average": 8.2
  },
  {
    "id": 100757,
    "name": "Outer Banks",
    "poster_path": "/ovDgO2LPfwdVRfvScAqo9aMiIW.jpg",
    "vote_average": 8.2
  },
  {
    "id": 62919,
    "name": "Containment",
    "poster_path": "/eeNd3ovnS8rztZgIpbCDx74VjSs.jpg",
    "vote_average": 6.9
  },
  {
    "id": 113988,
    "name": "DAHMER - Monster: The Jeffrey Dahmer Story",
    "poster_path": "/f2PVrphK0u81ES256lw3oAZuF3x.jpg",
    "vote_average": 8
  },
  {
    "id": 60574,
    "name": "Peaky Blinders",
    "poster_path": "/vUUqzWa2LnHIVqkaKVlVGkVcZIW.jpg",
    "vote_average": 8.5
  },
  {
    "id": 65494,
    "name": "The Crown",
    "poster_path": "/1M876KPjulVwppEpldhdc8V4o68.jpg",
    "vote_average": 8.2
  },
  {
    "id": 91239,
    "name": "Bridgerton",
    "poster_path": "/uXTg565ahu9RwonCX1V2Hex1NU6.jpg",
    "vote_average": 8
  },
  {
    "id": 2260,
    "name": "H2O: Just Add Water",
    "poster_path": "/2z4IKatNXHSDIC2XJgedTS4dsEo.jpg",
    "vote_average": 7.8
  }
];
