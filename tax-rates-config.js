/**
 * SATSARK FOR KALKULATORNORGE.NO – kontrollert 9. desember 2026, 2027-skatt lagt til 18. desember 2026
 *
 * Dette er fasiten for alle satser på nettstedet og i appen (qazi5313/kalkulator-norge).
 * Hver sats har offisiell kilde. Regler:
 *   1. En sats endres her FØRST, fra offisiell kilde (Skatteetaten, Regjeringen, NAV, Lovdata, Statens vegvesen).
 *   2. Deretter oppdateres fasiten i tests/cases.json, og så sidene og appen.
 *   3. Ingenting publiseres før `npm test` viser alle tester OK.
 *
 * NB: Sidene har fortsatt egne kopier av tallene i sin egen <script>. Testene (tests/run.mjs)
 * sjekker at det sidene faktisk viser stemmer med fasiten.
 */

const SATSER = {
  // Inntektsåret 2027 – skatt. PRIMÆRKILDE (vedtatt lovtekst):
  //   Stortingets skattevedtak 2027, vedtatt 14.12.2026 (Lovdata FOR-2026-12-14-2922): § 3-1 trinnskatt,
  //   § 6-1 minstefradrag, § 6-3 personfradrag. Vedtak om avgifter til folketrygden 2027 § 7 (trygdeavgift).
  //   Nedre grense 99 650 / 25 %: folketrygdloven § 23-3 fjerde ledd (ikke endret for 2027).
  // Kontrollert mot (offisielle kilder):
  //   Regjeringen, Skattesatser 2027 (etter budsjettenigheten):
  //   https://www.regjeringen.no/no/tema/okonomi-og-budsjett/skatter-og-avgifter/skatte-og-avgiftssatser/skattesatser-2027/id3173438/
  //   Regjeringen, Endringer i lover og regler fra 1. januar 2027 (18.12.2026)
  // Andre 2027-satser (G, barnetrygd, barnebidrag, trafikkforsikringsavgift, strøm) er IKKE lagt inn ennå –
  // se datoene i CALCULATION-ACCURACY-RULES.md. Sidene bruker 2026-tallene under for disse.
  2027: {
    skatt: {
      alminneligInntekt: 0.22,
      personfradrag: 121155,
      minstefradrag: { sats: 0.46, maks: 99550 },
      trinnskatt: [
        { fra: 235150, sats: 0.017 },
        { fra: 331050, sats: 0.040 },
        { fra: 754050, sats: 0.137 },
        { fra: 1019300, sats: 0.169 },
        { fra: 1525900, sats: 0.179 }
      ],
      trygdeavgift: { lonn: 0.075, naering: 0.107, pensjonOgUnder17Over69: 0.051, nedreGrense: 99650, opptrapping: 0.25 }
    },
    // Uendret fra 2026 (Regjeringen, Skattesatser 2027)
    reisefradrag: { satsPerKm: 1.90, egenandel: 12000, ovreGrenseForEgenandel: 120000 },
    // Vedtatt 2027-sats, gjelder fra 1. januar 2027 (Regjeringen, Avgiftssatser 2027). Ikke i bruk på strøm-siden ennå.
    elavgiftKrPerKwh: 0.0732
  },

  2026: {
    skatt: {
      // Regjeringen, Skattesatser 2026: https://www.regjeringen.no/no/tema/okonomi-og-budsjett/skatter-og-avgifter/skattesatser-2026/id3121978/
      alminneligInntekt: 0.22,
      personfradrag: 114540,
      minstefradrag: { sats: 0.46, maks: 95700 },
      // Skatteetaten: https://www.skatteetaten.no/satser/trinnskatt/
      trinnskatt: [
        { fra: 226100, sats: 0.017 },
        { fra: 318300, sats: 0.040 },
        { fra: 725050, sats: 0.137 },
        { fra: 980100, sats: 0.168 },
        { fra: 1467200, sats: 0.178 }
      ],
      // Regjeringen, Skattesatser 2026
      trygdeavgift: { lonn: 0.076, naering: 0.108, pensjonOgUnder17Over69: 0.051, nedreGrense: 99650, opptrapping: 0.25 }
    },
    // NAV, Grunnbeløpet: https://www.nav.no/grunnbelopet – G fra 1. mai 2026
    G: 136549,
    seksG: 819294,
    feriepenger: {
      // Ferieloven § 10. Tillegget for 60+ beregnes bare av grunnlag opp til 6G.
      lov: 0.102, femUker: 0.12, tillegg60: 0.023, tillegg60MaksGrunnlag: 819294
    },
    sykepenger: {
      // NAV: 100 % opp til 6G for arbeidstakere, arbeidsgiverperiode 16 dager.
      // Selvstendig næringsdrivende: 80 % fra dag 17 (uten tilleggsforsikring).
      arbeidsgiverperiodeDager: 16, dagerPerAar: 260, selvstendigDekning: 0.8
    },
    // Skatteetaten: https://www.skatteetaten.no/satser/fradrag-for-reiser-mellom-hjem-og-arbeid/?year=2026
    // Øvre grense 120 000 kr gjelder FØR egenandelen er trukket fra → maks fradrag 108 000 kr.
    reisefradrag: { satsPerKm: 1.90, egenandel: 12000, ovreGrenseForEgenandel: 120000 },
    // Skatteetaten, arbeidsgiveravgift 2026
    arbeidsgiveravgift: { '1': 0.141, '1a': 0.106, '2': 0.106, '3': 0.064, '4': 0.051, '4a': 0.079, '5': 0 },
    // Regjeringen, Avgiftssatser 2026
    mva: { generell: 0.25, mat: 0.15, lav: 0.12 },
    strom: {
      // Skatteetaten, avgift på elektrisk kraft 2026: alminnelig sats 7,13 øre/kWh hele året
      elavgiftKrPerKwh: 0.0713,
      enovaKrPerKwh: 0.01,
      // Regjeringen: strømstøtte 90 % av spotpris over 77 øre/kWh eks. mva fra 1. januar 2026, maks 5 000 kWh/mnd
      stromstotteTerskelOre: 77, stromstotteGrad: 0.9,
      // Norgespris: 50 øre/kWh inkl. mva (40 øre eks. mva), ut 2026
      norgesprisOreEksMva: 40
    },
    // Trafikkforsikringsavgift for avtaler fra 1. mars 2026 (Skatteetaten; NAF): 9,16 / 6,52 kr per døgn
    trafikkforsikringsavgift: { elbil: 3343, bensinDieselMedFilter: 2380, dieselUtenFilter: 2957 },
    // NAV: ordinær barnetrygd fra 1. februar 2026: https://www.nav.no/barnetrygd
    barnetrygd: 2012,
    barnebidrag: {
      // Lovdata, vedlegg 1 til barnelova (NAV-sjablonger) fra 1. juli 2026
      forbruksutgifter: { '0-5': 5870, '6-10': 7523, '11-14': 8789, '15-18': 9764 },
      boutgifter: 3811,
      samvaersfradrag: {
        '0-5':   [0, 386, 1277, 3249, 4078],
        '6-10':  [0, 510, 1690, 3825, 4801],
        '11-14': [0, 627, 2078, 4366, 5481],
        '15-18': [0, 696, 2306, 4684, 5880]
      },
      maksAndelAvUnderholdskostnad: 5 / 6,
      maksAndelAvInntekt: 0.25
    }
  },

  // Bare til 2025-sammenligningen på skatt.html (Regjeringen, Skattesatser 2025/2026)
  2025: {
    skatt: {
      alminneligInntekt: 0.22,
      personfradrag: 108550,
      minstefradrag: { sats: 0.46, maks: 92000 },
      trinnskatt: [
        { fra: 217400, sats: 0.017 },
        { fra: 306050, sats: 0.040 },
        { fra: 697150, sats: 0.137 },
        { fra: 942400, sats: 0.167 },
        { fra: 1410750, sats: 0.177 }
      ],
      trygdeavgift: { lonn: 0.077, nedreGrense: 99650, opptrapping: 0.25 }
    }
  }
};

if (typeof module !== 'undefined') module.exports = { SATSER };
