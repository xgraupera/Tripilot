import type { SeoGuideData } from "@/components/SeoTravelGuidePage";
import type { SeoLocale } from "@/lib/seoGuideRoutes";
import { getSeoGuideCanonicalSlugFromPath } from "@/lib/seoGuideRoutes";

type GuideMetadata = Record<
  SeoLocale,
  {
    title: string;
    description: string;
  }
>;

type SeoGuideEntry = {
  guide: SeoGuideData;
  metadata: GuideMetadata;
};

export const seoGuideEntries: SeoGuideEntry[] = [
  {
    metadata: {
      en: {
        title: "Cost of Living in Lisbon 2026 - Budget Calculator",
        description:
          "Estimate the cost of living in Lisbon for rent, food, transport, leisure, and safety margin with Tripilot's budget simulator.",
      },
      es: {
        title: "Coste de vida en Lisboa 2026 - Calculadora de presupuesto",
        description:
          "Estima el coste de vivir en Lisboa con alquiler, comida, transporte, ocio y margen de seguridad usando el simulador de Tripilot.",
      },
    },
    guide: {
      slug: "cost-of-living-lisbon",
      eyebrow: "Lisbon budget guide",
      h1: "Cost of Living in Lisbon (2026): What should you budget?",
      introQuestion:
        "If you are planning to spend a month or more in Lisbon, the question is simple: how much will normal life actually cost?",
      introAnswer:
        "Use this breakdown as a starting point, then adjust the simulator with your own rent, food, transport, and lifestyle.",
      monthlyLabel: "Months",
      breakdownTitle: "Monthly costs in Lisbon",
      breakdownIntro:
        "Lisbon is cheaper than many major Western capitals, but rent is no longer a bargain. Your neighborhood and housing choice define most of the budget.",
      costs: [
        {
          label: "Rent",
          low: 900,
          high: 1800,
          note: "Rooms and outer neighborhoods lower the total. Central one-bedroom apartments can climb quickly.",
        },
        {
          label: "Food",
          low: 350,
          high: 650,
          note: "Groceries and simple meals are manageable; frequent restaurants and brunch spots push this higher.",
        },
        {
          label: "Transport",
          low: 40,
          high: 90,
          note: "Public transport is efficient. Occasional rideshares and day trips add the swing cost.",
        },
        {
          label: "Leisure",
          low: 200,
          high: 500,
          note: "Coworking, gyms, surf trips, nightlife, and weekend travel are the main extras.",
        },
      ],
      simulatorTitle: "Try your own Lisbon budget simulation",
      simulatorIntro:
        "Adjust rent, food, transport, leisure, travelers, and safety margin to see if Lisbon fits your money plan.",
      realityTitle: "Reality check",
      realityText:
        "Lisbon gets expensive when rent is central, bookings are late, or every week includes restaurants and weekend trips. A 15-20% buffer is sensible.",
      ctaTitle: "Check the trip before you book",
      ctaText:
        "Tripilot turns a rough Lisbon estimate into a budget you can compare against bookings and real expenses.",
      ctaLabel: "Simulate your trip now",
      relatedTitle: "Related budget guides",
      faq: [
        {
          question: "Is Lisbon expensive in 2026?",
          answer:
            "Lisbon is not as cheap as older guides suggest. Rent is the biggest pressure, while food and transport can still be controlled.",
        },
        {
          question: "Can I live in Lisbon on 1500 EUR a month?",
          answer:
            "It can work with a room or outer neighborhood, but it is tight for a private central apartment and a social lifestyle.",
        },
        {
          question: "What is the biggest hidden cost?",
          answer:
            "Housing. A rent difference of a few hundred euros changes the whole monthly budget more than any other category.",
        },
      ],
      es: {
        eyebrow: "Guía de presupuesto de Lisboa",
        h1: "Coste de vida en Lisboa (2026): ¿cuánto deberías presupuestar?",
        introQuestion:
          "Si quieres pasar un mes o más en Lisboa, la pregunta es sencilla: ¿cuánto cuesta vivir allí de forma normal?",
        introAnswer:
          "Usa este desglose como punto de partida y ajusta después el simulador con tu alquiler, comida, transporte y estilo de vida.",
        monthlyLabel: "Meses",
        breakdownTitle: "Costes mensuales en Lisboa",
        breakdownIntro:
          "Lisboa sigue siendo más barata que muchas capitales occidentales, pero el alquiler ya no es una ganga. La zona y el tipo de vivienda mandan.",
        costs: [
          {
            label: "Alquiler",
            low: 900,
            high: 1800,
            note: "Habitaciones y barrios exteriores bajan el total. Un piso céntrico de una habitación puede subir rápido.",
          },
          {
            label: "Comida",
            low: 350,
            high: 650,
            note: "Supermercado y comidas sencillas son manejables; restaurantes y brunch frecuentes elevan el gasto.",
          },
          {
            label: "Transporte",
            low: 40,
            high: 90,
            note: "El transporte público funciona bien. Rideshares puntuales y excursiones añaden variación.",
          },
          {
            label: "Ocio",
            low: 200,
            high: 500,
            note: "Coworking, gimnasio, surf, vida nocturna y escapadas de fin de semana son los extras principales.",
          },
        ],
        simulatorTitle: "Prueba tu presupuesto para Lisboa",
        simulatorIntro:
          "Ajusta alquiler, comida, transporte, ocio, viajeros y margen para ver si Lisboa encaja con tu dinero.",
        realityTitle: "Comprobación realista",
        realityText:
          "Lisboa se encarece cuando el alquiler es céntrico, reservas tarde o cada semana incluye restaurantes y escapadas. Un margen del 15-20% es prudente.",
        ctaTitle: "Comprueba el viaje antes de reservar",
        ctaText:
          "Tripilot convierte una estimación de Lisboa en un presupuesto que puedes comparar con reservas y gastos reales.",
        ctaLabel: "Simula tu viaje ahora",
        relatedTitle: "Guías de presupuesto relacionadas",
        faq: [
          {
            question: "¿Lisboa es cara en 2026?",
            answer:
              "No es tan barata como dicen guías antiguas. El alquiler es la presión principal; comida y transporte se pueden controlar.",
          },
          {
            question: "¿Puedo vivir en Lisboa con 1500 EUR al mes?",
            answer:
              "Puede funcionar con habitación o barrio exterior, pero queda justo para un piso céntrico privado y vida social activa.",
          },
          {
            question: "¿Cuál es el mayor coste oculto?",
            answer:
              "La vivienda. Una diferencia de varios cientos de euros en alquiler cambia todo el presupuesto mensual.",
          },
        ],
      },
      defaultMonths: 1,
      defaultTravelers: 1,
      defaultBuffer: 15,
    },
  },
  {
    metadata: {
      en: {
        title: "Cost of Living in Vietnam 2026 - Budget Calculator",
        description:
          "Estimate Vietnam monthly living costs for accommodation, food, transport, leisure, and safety margin with Tripilot.",
      },
      es: {
        title: "Coste de vida en Vietnam 2026 - Calculadora de presupuesto",
        description:
          "Estima el coste mensual de vivir en Vietnam con alojamiento, comida, transporte, ocio y margen usando Tripilot.",
      },
    },
    guide: {
      slug: "cost-of-living-vietnam",
      eyebrow: "Vietnam budget guide",
      h1: "Cost of Living in Vietnam (2026): How much do you need?",
      introQuestion:
        "Vietnam can be affordable, but the real number changes a lot between Hanoi, Ho Chi Minh City, Da Nang, and beach towns.",
      introAnswer:
        "Start with a realistic monthly range, then use the simulator to match your city, comfort level, and margin.",
      monthlyLabel: "Months",
      breakdownTitle: "Monthly costs in Vietnam",
      breakdownIntro:
        "Vietnam rewards a local routine. Western restaurants, serviced apartments, taxis, and frequent trips are what usually lift the budget.",
      costs: [
        {
          label: "Rent",
          low: 300,
          high: 750,
          note: "Simple studios and local areas can be low. Expat districts and serviced apartments cost more.",
        },
        {
          label: "Food",
          low: 180,
          high: 380,
          note: "Local meals are inexpensive. Delivery, cafes, and international food change the monthly total.",
        },
        {
          label: "Transport",
          low: 40,
          high: 120,
          note: "Scooter rental, fuel, ride-hailing, and intercity buses or flights should be separated.",
        },
        {
          label: "Leisure",
          low: 120,
          high: 300,
          note: "Coworking, gyms, weekend trips, tours, and nightlife are the main variable costs.",
        },
      ],
      simulatorTitle: "Try your own Vietnam budget simulation",
      simulatorIntro:
        "Adjust housing, food, transport, leisure, travelers, and safety margin to see your realistic Vietnam total.",
      realityTitle: "Reality check",
      realityText:
        "Vietnam can stay cheap if you live locally. The budget rises when you use expat services, move cities often, or treat every week like a holiday.",
      ctaTitle: "Make the estimate usable",
      ctaText:
        "Tripilot helps you turn a Vietnam cost estimate into a live budget with categories, expenses, and risk checks.",
      ctaLabel: "Simulate your trip now",
      relatedTitle: "Related budget guides",
      faq: [
        {
          question: "Is Vietnam cheap for digital nomads?",
          answer:
            "It can be. A simple lifestyle is very affordable, but expat neighborhoods, delivery, taxis, and weekend trips add up.",
        },
        {
          question: "Can I live in Vietnam on 1000 EUR a month?",
          answer:
            "Often yes for one person with modest housing and local food. Add more margin for serviced apartments or frequent travel.",
        },
        {
          question: "Which city is cheapest?",
          answer:
            "Smaller cities and Da Nang are usually easier on the budget than central Ho Chi Minh City or premium areas of Hanoi.",
        },
      ],
      es: {
        eyebrow: "Guía de presupuesto de Vietnam",
        h1: "Coste de vida en Vietnam (2026): ¿cuánto necesitas?",
        introQuestion:
          "Vietnam puede ser asequible, pero la cifra cambia mucho entre Hanoi, Ho Chi Minh, Da Nang y zonas de playa.",
        introAnswer:
          "Empieza con un rango mensual realista y ajusta el simulador según ciudad, comodidad y margen.",
        monthlyLabel: "Meses",
        breakdownTitle: "Costes mensuales en Vietnam",
        breakdownIntro:
          "Vietnam premia una rutina local. Restaurantes occidentales, apartamentos con servicios, taxis y viajes frecuentes son lo que suele subir el gasto.",
        costs: [
          {
            label: "Alquiler",
            low: 300,
            high: 750,
            note: "Estudios sencillos y zonas locales pueden ser baratos. Barrios expat y serviced apartments cuestan más.",
          },
          {
            label: "Comida",
            low: 180,
            high: 380,
            note: "Comer local es económico. Delivery, cafeterías y comida internacional cambian el total mensual.",
          },
          {
            label: "Transporte",
            low: 40,
            high: 120,
            note: "Alquiler de moto, gasolina, apps de transporte y trayectos entre ciudades conviene separarlos.",
          },
          {
            label: "Ocio",
            low: 120,
            high: 300,
            note: "Coworking, gimnasio, escapadas, tours y vida nocturna son los costes variables principales.",
          },
        ],
        simulatorTitle: "Prueba tu presupuesto para Vietnam",
        simulatorIntro:
          "Ajusta vivienda, comida, transporte, ocio, viajeros y margen para ver tu total realista en Vietnam.",
        realityTitle: "Comprobación realista",
        realityText:
          "Vietnam puede seguir siendo barato si vives de forma local. El gasto sube con servicios expat, cambios frecuentes de ciudad o semanas de vacaciones continuas.",
        ctaTitle: "Haz útil la estimación",
        ctaText:
          "Tripilot convierte una estimación de Vietnam en un presupuesto vivo con categorías, gastos y lectura de riesgo.",
        ctaLabel: "Simula tu viaje ahora",
        relatedTitle: "Guías de presupuesto relacionadas",
        faq: [
          {
            question: "¿Vietnam es barato para nómadas digitales?",
            answer:
              "Puede serlo. Un estilo sencillo es muy asequible, pero barrios expat, delivery, taxis y escapadas suman rápido.",
          },
          {
            question: "¿Puedo vivir en Vietnam con 1000 EUR al mes?",
            answer:
              "A menudo sí para una persona con alojamiento modesto y comida local. Añade margen si quieres serviced apartment o viajar mucho.",
          },
          {
            question: "¿Qué ciudad es más barata?",
            answer:
              "Ciudades pequeñas y Da Nang suelen ser más fáciles para el presupuesto que el centro de Ho Chi Minh o zonas premium de Hanoi.",
          },
        ],
      },
      defaultMonths: 1,
      defaultTravelers: 1,
      defaultBuffer: 15,
    },
  },
  {
    metadata: {
      en: {
        title: "Cost of Living in Mexico City 2026 - Budget Calculator",
        description:
          "Estimate Mexico City monthly costs for rent, food, transport, leisure, and safety margin with Tripilot's calculator.",
      },
      es: {
        title:
          "Coste de vida en Ciudad de México 2026 - Calculadora de presupuesto",
        description:
          "Estima costes mensuales en Ciudad de México para alquiler, comida, transporte, ocio y margen con Tripilot.",
      },
    },
    guide: {
      slug: "cost-of-living-mexico-city",
      eyebrow: "Mexico City budget guide",
      h1: "Cost of Living in Mexico City (2026): Monthly budget guide",
      introQuestion:
        "Mexico City can feel affordable compared with the US or Western Europe, but popular neighborhoods are no longer cheap.",
      introAnswer:
        "Use this as a realistic monthly baseline, then adapt the simulator to your neighborhood and spending style.",
      monthlyLabel: "Months",
      breakdownTitle: "Monthly costs in Mexico City",
      breakdownIntro:
        "The city has a wide range. Roma, Condesa, Polanco, and short-term rentals can look very different from local neighborhoods.",
      costs: [
        {
          label: "Rent",
          low: 650,
          high: 1300,
          note: "Private apartments in popular areas carry the premium. Local neighborhoods or shared flats reduce it.",
        },
        {
          label: "Food",
          low: 300,
          high: 550,
          note: "Markets and casual meals are good value. Specialty coffee, delivery, and dining out lift the total.",
        },
        {
          label: "Transport",
          low: 50,
          high: 150,
          note: "Public transport is cheap; rideshares are convenient but easy to overuse.",
        },
        {
          label: "Leisure",
          low: 200,
          high: 450,
          note: "Museums, nightlife, gyms, coworking, and weekend trips are the flexible part of the budget.",
        },
      ],
      simulatorTitle: "Try your own Mexico City budget simulation",
      simulatorIntro:
        "Adjust rent, food, transport, leisure, travelers, and safety margin to see your monthly CDMX estimate.",
      realityTitle: "Reality check",
      realityText:
        "Mexico City stays manageable when rent is controlled. The budget drifts when every week includes rideshares, restaurants, and premium neighborhoods.",
      ctaTitle: "See if the plan fits",
      ctaText:
        "Tripilot lets you simulate Mexico City costs and then track real spending once the trip starts.",
      ctaLabel: "Simulate your trip now",
      relatedTitle: "Related budget guides",
      faq: [
        {
          question: "Is Mexico City expensive in 2026?",
          answer:
            "It depends on neighborhood and lifestyle. It can be good value, but popular areas and short-term rentals are much pricier than before.",
        },
        {
          question: "Can I live in Mexico City on 1500 EUR a month?",
          answer:
            "It can work for one person with controlled rent. It becomes tight with a premium apartment and frequent restaurants.",
        },
        {
          question: "What should I watch most?",
          answer:
            "Rent and rideshares. They are the two categories most likely to quietly push the monthly total up.",
        },
      ],
      es: {
        eyebrow: "Guía de presupuesto de Ciudad de México",
        h1: "Coste de vida en Ciudad de México (2026): presupuesto mensual",
        introQuestion:
          "Ciudad de México puede parecer asequible frente a EE. UU. o Europa occidental, pero los barrios populares ya no son baratos.",
        introAnswer:
          "Usa esto como base mensual realista y ajusta el simulador según zona y estilo de gasto.",
        monthlyLabel: "Meses",
        breakdownTitle: "Costes mensuales en Ciudad de México",
        breakdownIntro:
          "La ciudad tiene mucho rango. Roma, Condesa, Polanco y alquileres de corta estancia pueden cambiar mucho el presupuesto.",
        costs: [
          {
            label: "Alquiler",
            low: 650,
            high: 1300,
            note: "Los pisos privados en zonas populares tienen prima. Barrios locales o piso compartido reducen el coste.",
          },
          {
            label: "Comida",
            low: 300,
            high: 550,
            note: "Mercados y comidas casuales tienen buen valor. Café especial, delivery y restaurantes suben el total.",
          },
          {
            label: "Transporte",
            low: 50,
            high: 150,
            note: "El transporte público es barato; los rideshares son cómodos pero se acumulan rápido.",
          },
          {
            label: "Ocio",
            low: 200,
            high: 450,
            note: "Museos, vida nocturna, gimnasio, coworking y escapadas son la parte flexible del presupuesto.",
          },
        ],
        simulatorTitle: "Prueba tu presupuesto para Ciudad de México",
        simulatorIntro:
          "Ajusta alquiler, comida, transporte, ocio, viajeros y margen para ver tu estimación mensual en CDMX.",
        realityTitle: "Comprobación realista",
        realityText:
          "Ciudad de México se mantiene manejable si controlas el alquiler. El presupuesto se desvía con rideshares, restaurantes y barrios premium cada semana.",
        ctaTitle: "Comprueba si el plan encaja",
        ctaText:
          "Tripilot te permite simular costes en Ciudad de México y controlar el gasto real cuando empieza el viaje.",
        ctaLabel: "Simula tu viaje ahora",
        relatedTitle: "Guías de presupuesto relacionadas",
        faq: [
          {
            question: "¿Ciudad de México es cara en 2026?",
            answer:
              "Depende de la zona y del estilo de vida. Puede tener buen valor, pero barrios populares y alquileres temporales son más caros que antes.",
          },
          {
            question: "¿Puedo vivir en Ciudad de México con 1500 EUR al mes?",
            answer:
              "Puede funcionar para una persona con alquiler controlado. Se ajusta si quieres piso premium y restaurantes frecuentes.",
          },
          {
            question: "¿Qué debo vigilar más?",
            answer:
              "Alquiler y rideshares. Son las dos categorías que más suelen subir el total mensual sin que se note.",
          },
        ],
      },
      defaultMonths: 1,
      defaultTravelers: 1,
      defaultBuffer: 15,
    },
  },
  {
    metadata: {
      en: {
        title: "Thailand 1 Month Budget 2026 - Travel Budget Calculator",
        description:
          "Plan a realistic one month Thailand budget for accommodation, food, transport, activities, and safety margin with Tripilot.",
      },
      es: {
        title: "Presupuesto Tailandia 1 mes 2026 - Calculadora de viaje",
        description:
          "Planifica un presupuesto realista para un mes en Tailandia con alojamiento, comida, transporte, actividades y margen.",
      },
    },
    guide: {
      slug: "budget-thailand-1-month",
      eyebrow: "Thailand budget guide",
      h1: "Budget for Thailand for 1 Month (2026): What will it cost?",
      introQuestion:
        "Thailand can be a budget destination, but one month can still vary wildly depending on islands, nightlife, and comfort.",
      introAnswer:
        "Start with realistic monthly categories, then test your route and safety margin in the simulator.",
      monthlyLabel: "Months",
      breakdownTitle: "One month costs in Thailand",
      breakdownIntro:
        "Street food and guesthouses keep Thailand affordable. Islands, diving, domestic flights, and nightlife are the classic budget breakers.",
      costs: [
        {
          label: "Accommodation",
          low: 350,
          high: 900,
          note: "Hostels and guesthouses keep costs low. Private rooms, islands, and peak season raise the range.",
        },
        {
          label: "Food",
          low: 250,
          high: 500,
          note: "Local food is excellent value. Western meals, cafes, and drinks change the daily average.",
        },
        {
          label: "Transport",
          low: 120,
          high: 350,
          note: "Local transport is cheap; ferries, trains, buses, and domestic flights need a separate allowance.",
        },
        {
          label: "Activities",
          low: 200,
          high: 500,
          note: "Tours, diving, nightlife, temples, national parks, and island hopping create most variation.",
        },
      ],
      simulatorTitle: "Try your own Thailand month budget",
      simulatorIntro:
        "Adjust accommodation, food, transport, activities, travelers, and margin to see whether your one-month Thailand plan works.",
      realityTitle: "Reality check",
      realityText:
        "Thailand becomes expensive when you move too often or spend heavily on islands and nightlife. Keep a buffer for ferries, tours, and last-minute stays.",
      ctaTitle: "Know before the month starts",
      ctaText:
        "Tripilot helps you simulate Thailand first, then compare the estimate with real bookings and expenses.",
      ctaLabel: "Simulate your trip now",
      relatedTitle: "Related budget guides",
      faq: [
        {
          question: "How much do I need for one month in Thailand?",
          answer:
            "A lean traveler can stay below 1000 EUR before flights. A more comfortable month often lands around 1200-2200 EUR.",
        },
        {
          question: "Are the islands much more expensive?",
          answer:
            "Usually yes. Accommodation, ferries, tours, and nightlife can lift the daily average compared with Chiang Mai or local Bangkok routines.",
        },
        {
          question: "Should flights be included?",
          answer:
            "Long-haul flights are best tracked separately. Domestic flights or ferries inside Thailand should be included in the trip budget.",
        },
      ],
      es: {
        eyebrow: "Guía de presupuesto de Tailandia",
        h1: "Presupuesto para Tailandia durante 1 mes (2026): ¿cuánto cuesta?",
        introQuestion:
          "Tailandia puede ser un destino económico, pero un mes cambia mucho según islas, vida nocturna y comodidad.",
        introAnswer:
          "Empieza con categorías mensuales realistas y prueba tu ruta y margen en el simulador.",
        monthlyLabel: "Meses",
        breakdownTitle: "Costes de un mes en Tailandia",
        breakdownIntro:
          "La comida callejera y guesthouses mantienen Tailandia asequible. Islas, buceo, vuelos internos y vida nocturna rompen el presupuesto.",
        costs: [
          {
            label: "Alojamiento",
            low: 350,
            high: 900,
            note: "Hostels y guesthouses bajan el coste. Habitaciones privadas, islas y temporada alta suben el rango.",
          },
          {
            label: "Comida",
            low: 250,
            high: 500,
            note: "La comida local tiene gran valor. Comida occidental, cafeterías y bebidas cambian el promedio diario.",
          },
          {
            label: "Transporte",
            low: 120,
            high: 350,
            note: "El transporte local es barato; ferris, trenes, buses y vuelos internos necesitan partida propia.",
          },
          {
            label: "Actividades",
            low: 200,
            high: 500,
            note: "Tours, buceo, vida nocturna, templos, parques nacionales e islas crean la mayor variación.",
          },
        ],
        simulatorTitle: "Prueba tu presupuesto mensual para Tailandia",
        simulatorIntro:
          "Ajusta alojamiento, comida, transporte, actividades, viajeros y margen para ver si tu mes en Tailandia funciona.",
        realityTitle: "Comprobación realista",
        realityText:
          "Tailandia se encarece cuando te mueves demasiado o gastas mucho en islas y noche. Deja margen para ferris, tours y alojamientos de última hora.",
        ctaTitle: "Compruébalo antes de empezar el mes",
        ctaText:
          "Tripilot te ayuda a simular Tailandia primero y comparar después con reservas y gastos reales.",
        ctaLabel: "Simula tu viaje ahora",
        relatedTitle: "Guías de presupuesto relacionadas",
        faq: [
          {
            question: "¿Cuánto necesito para un mes en Tailandia?",
            answer:
              "Un viajero ajustado puede bajar de 1000 EUR sin vuelos. Un mes más cómodo suele estar entre 1200 y 2200 EUR.",
          },
          {
            question: "¿Las islas son mucho más caras?",
            answer:
              "Normalmente sí. Alojamiento, ferris, tours y vida nocturna suben el promedio frente a Chiang Mai o una rutina local en Bangkok.",
          },
          {
            question: "¿Incluyo los vuelos?",
            answer:
              "Los vuelos largos conviene separarlos. Vuelos internos o ferris dentro de Tailandia sí deberían entrar en el presupuesto del viaje.",
          },
        ],
      },
      defaultMonths: 1,
      defaultTravelers: 1,
      defaultBuffer: 15,
    },
  },
  {
    metadata: {
      en: {
        title: "Is Japan Expensive in 2026? Travel Budget Calculator",
        description:
          "Find out whether Japan is expensive for your route. Estimate accommodation, food, transport, activities, and margin with Tripilot.",
      },
      es: {
        title: "¿Japón es caro en 2026? Calculadora de presupuesto",
        description:
          "Comprueba si Japón es caro para tu ruta. Estima alojamiento, comida, transporte, actividades y margen con Tripilot.",
      },
    },
    guide: {
      slug: "is-japan-expensive",
      eyebrow: "Japan budget guide",
      h1: "Is Japan Expensive in 2026? A realistic budget answer",
      introQuestion:
        "Japan has a reputation for being expensive, but the real answer depends on hotels, trains, food choices, and how fast you move.",
      introAnswer:
        "Use the numbers below to understand the pressure points, then run your own Japan simulation.",
      monthlyLabel: "Months",
      breakdownTitle: "Japan cost pressure points",
      breakdownIntro:
        "Food can be surprisingly reasonable. Accommodation and long-distance transport are usually what make Japan feel expensive.",
      costs: [
        {
          label: "Accommodation",
          low: 900,
          high: 1800,
          note: "Hostels and business hotels help. Tokyo, Kyoto, cherry blossom season, and late bookings raise the cost.",
        },
        {
          label: "Food",
          low: 450,
          high: 800,
          note: "Konbini, ramen, and casual restaurants are efficient. Cafes, omakase, and hotel meals lift the total.",
        },
        {
          label: "Transport",
          low: 300,
          high: 800,
          note: "Local transit is fair; shinkansen routes and multi-city trips are the main variable.",
        },
        {
          label: "Activities",
          low: 250,
          high: 650,
          note: "Temples, museums, day trips, luggage forwarding, shopping, and experiences can accumulate quickly.",
        },
      ],
      simulatorTitle: "Try your own Japan cost simulation",
      simulatorIntro:
        "Adjust accommodation, food, transport, activities, travelers, and margin to see if Japan is expensive for your specific plan.",
      realityTitle: "Reality check",
      realityText:
        "Japan is manageable when you book early, pick fewer bases, and balance casual food with paid experiences. Moving cities too often is the classic budget spike.",
      ctaTitle: "Answer it with your own route",
      ctaText:
        "Tripilot lets you estimate Japan before booking and then track whether real expenses are drifting from the forecast.",
      ctaLabel: "Simulate your trip now",
      relatedTitle: "Related budget guides",
      faq: [
        {
          question: "Is Japan expensive for tourists?",
          answer:
            "It can be, but not always. Food and local transport are reasonable; hotels and long-distance trains are the bigger risks.",
        },
        {
          question: "How do I make Japan cheaper?",
          answer:
            "Book accommodation early, reduce city changes, use casual restaurants, and choose day trips carefully.",
        },
        {
          question: "What budget should I use for one month?",
          answer:
            "A realistic month before flights often sits around 2200-4000 EUR depending on hotels, route, and activities.",
        },
      ],
      es: {
        eyebrow: "Guía de presupuesto de Japón",
        h1: "¿Japón es caro en 2026? Una respuesta realista",
        introQuestion:
          "Japón tiene fama de caro, pero la respuesta real depende de hoteles, trenes, comida y ritmo de viaje.",
        introAnswer:
          "Usa estas cifras para entender los puntos de presión y después simula tu propio viaje a Japón.",
        monthlyLabel: "Meses",
        breakdownTitle: "Puntos que encarecen Japón",
        breakdownIntro:
          "La comida puede ser sorprendentemente razonable. Alojamiento y transporte de larga distancia suelen hacer que Japón parezca caro.",
        costs: [
          {
            label: "Alojamiento",
            low: 900,
            high: 1800,
            note: "Hostels y business hotels ayudan. Tokio, Kioto, sakura y reservas tardías suben el coste.",
          },
          {
            label: "Comida",
            low: 450,
            high: 800,
            note: "Konbini, ramen y restaurantes casuales son eficientes. Cafés, omakase y comidas de hotel elevan el total.",
          },
          {
            label: "Transporte",
            low: 300,
            high: 800,
            note: "El transporte local es razonable; shinkansen y rutas por varias ciudades son la variable principal.",
          },
          {
            label: "Actividades",
            low: 250,
            high: 650,
            note: "Templos, museos, excursiones, envío de maletas, compras y experiencias se acumulan rápido.",
          },
        ],
        simulatorTitle: "Prueba tu simulación de coste para Japón",
        simulatorIntro:
          "Ajusta alojamiento, comida, transporte, actividades, viajeros y margen para ver si Japón es caro en tu plan concreto.",
        realityTitle: "Comprobación realista",
        realityText:
          "Japón es manejable si reservas pronto, eliges menos bases y equilibras comida casual con experiencias. Cambiar mucho de ciudad dispara el presupuesto.",
        ctaTitle: "Respóndelo con tu propia ruta",
        ctaText:
          "Tripilot te permite estimar Japón antes de reservar y controlar después si el gasto real se desvía del forecast.",
        ctaLabel: "Simula tu viaje ahora",
        relatedTitle: "Guías de presupuesto relacionadas",
        faq: [
          {
            question: "¿Japón es caro para turistas?",
            answer:
              "Puede serlo, pero no siempre. Comida y transporte local son razonables; hoteles y trenes largos son los mayores riesgos.",
          },
          {
            question: "¿Cómo hago Japón más barato?",
            answer:
              "Reserva alojamiento pronto, reduce cambios de ciudad, come en sitios casuales y elige bien las excursiones.",
          },
          {
            question: "¿Qué presupuesto uso para un mes?",
            answer:
              "Un mes realista antes de vuelos suele estar entre 2200 y 4000 EUR según hoteles, ruta y actividades.",
          },
        ],
      },
      defaultMonths: 1,
      defaultTravelers: 1,
      defaultBuffer: 15,
    },
  },
];

seoGuideEntries.push(
  {
    metadata: {
      en: {
        title: "Cost of Living in Seoul 2026 - Budget Calculator",
        description:
          "Estimate monthly Seoul costs for rent, food, transit, cafes, leisure, and safety margin with Tripilot.",
      },
      es: {
        title: "Coste de vida en Seúl 2026 - Calculadora de presupuesto",
        description:
          "Estima costes mensuales en Seúl para alquiler, comida, transporte, cafés, ocio y margen con Tripilot.",
      },
    },
    guide: {
      slug: "cost-of-living-seoul",
      eyebrow: "Seoul budget guide",
      h1: "Cost of Living in Seoul (2026): Monthly budget guide",
      introQuestion:
        "Seoul can feel efficient and affordable day to day, but rent, cafes, nightlife, and shopping can quickly change the monthly total.",
      introAnswer:
        "Use this breakdown to set a realistic baseline, then adjust the simulator for your neighborhood and lifestyle.",
      monthlyLabel: "Months",
      breakdownTitle: "Monthly costs in Seoul",
      breakdownIntro:
        "Public transport and casual food help the budget. Private studios, premium neighborhoods, cafes, and frequent nights out create the swing.",
      costs: [
        {
          label: "Rent",
          low: 650,
          high: 1300,
          note: "Goshiwon or shared housing is cheaper. Studios in Hongdae, Gangnam, or central areas can climb quickly.",
        },
        {
          label: "Food",
          low: 350,
          high: 650,
          note: "Kimbap, soups, and cafeterias are efficient. Cafes, delivery, and international food add up.",
        },
        {
          label: "Transport",
          low: 60,
          high: 140,
          note: "Metro and buses are reliable. Taxis and weekend trips should be tracked separately.",
        },
        {
          label: "Leisure",
          low: 250,
          high: 550,
          note: "Cafes, nightlife, gyms, shopping, museums, and KTX day trips are the flexible part.",
        },
      ],
      simulatorTitle: "Try your own Seoul budget simulation",
      simulatorIntro:
        "Adjust rent, food, transit, leisure, travelers, and margin to see if Seoul fits your monthly plan.",
      realityTitle: "Reality check",
      realityText:
        "Seoul stays manageable when rent is controlled. It gets tight when every week includes cafes, taxis, shopping, and premium neighborhoods.",
      ctaTitle: "Check Seoul before you commit",
      ctaText:
        "Tripilot turns a Seoul estimate into a budget you can compare against bookings and real expenses.",
      ctaLabel: "Simulate your trip now",
      relatedTitle: "Related budget guides",
      faq: [
        {
          question: "Is Seoul expensive for digital nomads?",
          answer:
            "It can be moderate if housing is controlled. Private studios, cafes, and nightlife are the categories that usually raise the total.",
        },
        {
          question: "Can I live in Seoul on 1500 EUR a month?",
          answer:
            "It can work with modest housing and local food, but it is tight with a private central studio and frequent paid activities.",
        },
        {
          question: "What is the biggest hidden cost?",
          answer:
            "Lifestyle drift: cafes, taxis, shopping, and nights out can quietly add hundreds per month.",
        },
      ],
      es: {
        eyebrow: "Guía de presupuesto de Seúl",
        h1: "Coste de vida en Seúl (2026): presupuesto mensual",
        introQuestion:
          "Seúl puede parecer eficiente y manejable en el día a día, pero alquiler, cafés, noche y compras cambian rápido el total mensual.",
        introAnswer:
          "Usa este desglose como base realista y ajusta el simulador según barrio y estilo de vida.",
        monthlyLabel: "Meses",
        breakdownTitle: "Costes mensuales en Seúl",
        breakdownIntro:
          "El transporte público y la comida casual ayudan. Estudios privados, zonas premium, cafés y noches frecuentes son la parte variable.",
        costs: [
          {
            label: "Alquiler",
            low: 650,
            high: 1300,
            note: "Goshiwon o piso compartido baja el coste. Estudios en Hongdae, Gangnam o zonas céntricas suben rápido.",
          },
          {
            label: "Comida",
            low: 350,
            high: 650,
            note: "Kimbap, sopas y cafeterías locales son eficientes. Cafés, delivery y comida internacional suman.",
          },
          {
            label: "Transporte",
            low: 60,
            high: 140,
            note: "Metro y buses funcionan muy bien. Taxis y escapadas de fin de semana conviene separarlos.",
          },
          {
            label: "Ocio",
            low: 250,
            high: 550,
            note: "Cafés, vida nocturna, gimnasio, compras, museos y KTX son la parte flexible.",
          },
        ],
        simulatorTitle: "Prueba tu presupuesto para Seúl",
        simulatorIntro:
          "Ajusta alquiler, comida, transporte, ocio, viajeros y margen para ver si Seúl encaja.",
        realityTitle: "Comprobación realista",
        realityText:
          "Seúl se mantiene manejable si controlas el alquiler. Se ajusta cuando cada semana incluye cafés, taxis, compras y zonas premium.",
        ctaTitle: "Comprueba Seúl antes de comprometerte",
        ctaText:
          "Tripilot convierte una estimación de Seúl en un presupuesto que puedes comparar con reservas y gastos reales.",
        ctaLabel: "Simula tu viaje ahora",
        relatedTitle: "Guías de presupuesto relacionadas",
        faq: [
          {
            question: "¿Seúl es caro para nómadas digitales?",
            answer:
              "Puede ser moderado si controlas vivienda. Estudios privados, cafés y noche suelen subir el total.",
          },
          {
            question: "¿Puedo vivir en Seúl con 1500 EUR al mes?",
            answer:
              "Puede funcionar con alojamiento modesto y comida local, pero queda justo con estudio céntrico y muchas actividades.",
          },
          {
            question: "¿Cuál es el coste oculto principal?",
            answer:
              "El lifestyle drift: cafés, taxis, compras y salidas pueden sumar cientos al mes sin darte cuenta.",
          },
        ],
      },
      defaultMonths: 1,
      defaultTravelers: 1,
      defaultBuffer: 15,
    },
  },
  {
    metadata: {
      en: {
        title: "Is Seoul Expensive in 2026? Travel Budget Calculator",
        description:
          "Check if Seoul is expensive for your stay with realistic accommodation, food, transport, leisure, and safety margin estimates.",
      },
      es: {
        title: "¿Seúl es caro en 2026? Calculadora de presupuesto",
        description:
          "Comprueba si Seúl es caro para tu estancia con alojamiento, comida, transporte, ocio y margen.",
      },
    },
    guide: {
      slug: "is-seoul-expensive",
      eyebrow: "Seoul cost check",
      h1: "Is Seoul Expensive in 2026? What actually drives the cost",
      introQuestion:
        "Seoul is not expensive in every category. The real pressure comes from housing choice, social habits, and how often you leave the city.",
      introAnswer:
        "Use this page to separate unavoidable costs from lifestyle costs before you book.",
      monthlyLabel: "Months",
      breakdownTitle: "Where Seoul gets expensive",
      breakdownIntro:
        "A local routine can stay reasonable. A visitor routine of private studios, cafes, taxis, and nightlife moves the number fast.",
      costs: [
        {
          label: "Accommodation",
          low: 750,
          high: 1500,
          note: "Location and deposit rules matter. Short stays usually cost more than local long leases.",
        },
        {
          label: "Food",
          low: 350,
          high: 700,
          note: "Casual Korean meals are good value; trendy cafes and delivery are the budget leak.",
        },
        {
          label: "Transit",
          low: 60,
          high: 180,
          note: "Local transit is efficient. KTX trips, airport transfers, and taxis need their own allowance.",
        },
        {
          label: "Social life",
          low: 250,
          high: 650,
          note: "Cafes, nightlife, shopping, concerts, and beauty services create most of the emotional spending.",
        },
      ],
      simulatorTitle: "Test your Seoul plan",
      simulatorIntro:
        "Adjust the categories to see whether Seoul is safe, tight, or expensive for your exact stay.",
      realityTitle: "Reality check",
      realityText:
        "Seoul feels affordable when you live locally. It feels expensive when the trip becomes cafe-heavy, taxi-heavy, and shopping-heavy.",
      ctaTitle: "Answer it with your own numbers",
      ctaText:
        "Tripilot helps you simulate Seoul before travel and then compare the estimate with real spending.",
      ctaLabel: "Simulate your trip now",
      relatedTitle: "Related budget guides",
      faq: [
        {
          question: "Is Seoul more expensive than Tokyo?",
          answer:
            "Often similar for housing and lifestyle, but Seoul can be cheaper for local food and daily transport.",
        },
        {
          question: "What should I cut first?",
          answer:
            "Choose cheaper housing first. Then control cafes, taxis, shopping, and weekend trips.",
        },
        {
          question: "Is public transport enough?",
          answer:
            "Yes for most city days. Budget separately for airport transfers, late-night taxis, and intercity travel.",
        },
      ],
      es: {
        eyebrow: "Chequeo de coste de Seúl",
        h1: "¿Seúl es caro en 2026? Lo que realmente sube el coste",
        introQuestion:
          "Seúl no es caro en todas las categorías. La presión viene de vivienda, vida social y escapadas.",
        introAnswer:
          "Usa esta página para separar costes inevitables de costes de estilo de vida antes de reservar.",
        monthlyLabel: "Meses",
        breakdownTitle: "Dónde se encarece Seúl",
        breakdownIntro:
          "Una rutina local puede ser razonable. Una rutina de visitante con estudio privado, cafés, taxis y noche sube rápido.",
        costs: [
          {
            label: "Alojamiento",
            low: 750,
            high: 1500,
            note: "Zona y condiciones de depósito importan. Estancias cortas suelen costar más que alquiler local largo.",
          },
          {
            label: "Comida",
            low: 350,
            high: 700,
            note: "La comida coreana casual tiene buen valor; cafés de moda y delivery filtran presupuesto.",
          },
          {
            label: "Transporte",
            low: 60,
            high: 180,
            note: "El transporte urbano es eficiente. KTX, aeropuerto y taxis necesitan partida propia.",
          },
          {
            label: "Vida social",
            low: 250,
            high: 650,
            note: "Cafés, noche, compras, conciertos y belleza concentran mucho gasto emocional.",
          },
        ],
        simulatorTitle: "Prueba tu plan de Seúl",
        simulatorIntro:
          "Ajusta categorías para ver si Seúl queda seguro, justo o caro en tu estancia.",
        realityTitle: "Comprobación realista",
        realityText:
          "Seúl parece asequible con rutina local. Parece caro si el viaje gira alrededor de cafés, taxis y compras.",
        ctaTitle: "Respóndelo con tus números",
        ctaText:
          "Tripilot te ayuda a simular Seúl antes de viajar y comparar luego con gasto real.",
        ctaLabel: "Simula tu viaje ahora",
        relatedTitle: "Guías de presupuesto relacionadas",
        faq: [
          {
            question: "¿Seúl es más caro que Tokio?",
            answer:
              "Suele ser parecido en vivienda y estilo de vida, pero Seúl puede ser más barato en comida local y transporte diario.",
          },
          {
            question: "¿Qué recorto primero?",
            answer:
              "Primero vivienda. Luego controla cafés, taxis, compras y escapadas.",
          },
          {
            question: "¿Basta con transporte público?",
            answer:
              "Sí, para casi todos los días. Separa aeropuerto, taxis nocturnos y viajes entre ciudades.",
          },
        ],
      },
      defaultMonths: 1,
      defaultTravelers: 1,
      defaultBuffer: 15,
    },
  },
  {
    metadata: {
      en: {
        title: "Cost of Living in Taiwan 2026 - Budget Calculator",
        description:
          "Estimate Taiwan monthly costs for rent, food, transport, leisure, and safety margin with Tripilot.",
      },
      es: {
        title: "Coste de vida en Taiwán 2026 - Calculadora de presupuesto",
        description:
          "Estima costes mensuales en Taiwán para alquiler, comida, transporte, ocio y margen con Tripilot.",
      },
    },
    guide: {
      slug: "cost-of-living-taiwan",
      eyebrow: "Taiwan budget guide",
      h1: "Cost of Living in Taiwan (2026): Monthly budget guide",
      introQuestion:
        "Taiwan can be very livable, but Taipei rents and frequent weekend trips can change the monthly budget.",
      introAnswer:
        "Start with this range, then simulate your own city mix, lifestyle, and buffer.",
      monthlyLabel: "Months",
      breakdownTitle: "Monthly costs in Taiwan",
      breakdownIntro:
        "Night markets, public transport, and casual food help. Taipei rent, cafes, gyms, and island travel are the main swing costs.",
      costs: [
        {
          label: "Rent",
          low: 500,
          high: 1100,
          note: "Taipei is the premium. Taichung, Tainan, and Kaohsiung can be easier on housing.",
        },
        {
          label: "Food",
          low: 300,
          high: 550,
          note: "Night markets and casual meals are efficient. Western meals and cafes raise the average.",
        },
        {
          label: "Transport",
          low: 45,
          high: 120,
          note: "Metro and buses are affordable. HSR and weekend travel should be separate.",
        },
        {
          label: "Leisure",
          low: 180,
          high: 420,
          note: "Gyms, cafes, hikes, museums, nightlife, and short trips create the variation.",
        },
      ],
      simulatorTitle: "Try your own Taiwan budget simulation",
      simulatorIntro:
        "Adjust rent, food, transport, leisure, travelers, and margin to see your Taiwan monthly total.",
      realityTitle: "Reality check",
      realityText:
        "Taiwan stays affordable with local food and public transport. Taipei rent and frequent HSR/weekend trips are the main budget risks.",
      ctaTitle: "Check Taiwan before you travel",
      ctaText:
        "Tripilot turns a Taiwan estimate into a practical budget you can update with bookings and real expenses.",
      ctaLabel: "Simulate your trip now",
      relatedTitle: "Related budget guides",
      faq: [
        {
          question: "Is Taiwan cheap for long stays?",
          answer:
            "It can be good value, especially outside Taipei. Housing and weekend travel decide the final number.",
        },
        {
          question: "Can I live in Taiwan on 1200 EUR a month?",
          answer:
            "Possible outside premium Taipei housing, especially with local food and controlled leisure spending.",
        },
        {
          question: "What should I separate in the budget?",
          answer:
            "Separate HSR, weekend trips, scooters, gyms, and cafes from basic daily food and transit.",
        },
      ],
      es: {
        eyebrow: "Guía de presupuesto de Taiwán",
        h1: "Coste de vida en Taiwán (2026): presupuesto mensual",
        introQuestion:
          "Taiwán puede ser muy vivible, pero alquiler en Taipei y escapadas frecuentes cambian el presupuesto.",
        introAnswer:
          "Empieza con este rango y simula después tu mezcla de ciudad, estilo de vida y margen.",
        monthlyLabel: "Meses",
        breakdownTitle: "Costes mensuales en Taiwán",
        breakdownIntro:
          "Mercados nocturnos, transporte público y comida casual ayudan. Alquiler en Taipei, cafés, gimnasios y viajes por la isla son la parte variable.",
        costs: [
          {
            label: "Alquiler",
            low: 500,
            high: 1100,
            note: "Taipei tiene prima. Taichung, Tainan y Kaohsiung suelen ser más fáciles en vivienda.",
          },
          {
            label: "Comida",
            low: 300,
            high: 550,
            note: "Mercados nocturnos y comidas casuales son eficientes. Comida occidental y cafés suben el promedio.",
          },
          {
            label: "Transporte",
            low: 45,
            high: 120,
            note: "Metro y buses son asequibles. HSR y escapadas de fin de semana van aparte.",
          },
          {
            label: "Ocio",
            low: 180,
            high: 420,
            note: "Gimnasios, cafés, rutas, museos, noche y viajes cortos crean variación.",
          },
        ],
        simulatorTitle: "Prueba tu presupuesto para Taiwán",
        simulatorIntro:
          "Ajusta alquiler, comida, transporte, ocio, viajeros y margen para ver tu total mensual.",
        realityTitle: "Comprobación realista",
        realityText:
          "Taiwán se mantiene asequible con comida local y transporte público. Alquiler en Taipei y HSR frecuente son el riesgo.",
        ctaTitle: "Comprueba Taiwán antes de viajar",
        ctaText:
          "Tripilot convierte una estimación de Taiwán en un presupuesto que puedes actualizar con reservas y gastos reales.",
        ctaLabel: "Simula tu viaje ahora",
        relatedTitle: "Guías de presupuesto relacionadas",
        faq: [
          {
            question: "¿Taiwán es barato para estancias largas?",
            answer:
              "Puede tener buen valor, sobre todo fuera de Taipei. Vivienda y viajes de fin de semana deciden el total.",
          },
          {
            question: "¿Puedo vivir en Taiwán con 1200 EUR al mes?",
            answer:
              "Es posible fuera de vivienda premium en Taipei, con comida local y ocio controlado.",
          },
          {
            question: "¿Qué separo en el presupuesto?",
            answer:
              "Separa HSR, escapadas, scooter, gimnasio y cafés de comida y transporte diarios.",
          },
        ],
      },
      defaultMonths: 1,
      defaultTravelers: 1,
      defaultBuffer: 15,
    },
  },
  {
    metadata: {
      en: {
        title: "Is Taiwan Expensive in 2026? Travel Budget Calculator",
        description:
          "Check whether Taiwan is expensive for your plan with realistic rent, food, transport, leisure, and buffer estimates.",
      },
      es: {
        title: "¿Taiwán es caro en 2026? Calculadora de presupuesto",
        description:
          "Comprueba si Taiwán es caro para tu plan con alquiler, comida, transporte, ocio y margen.",
      },
    },
    guide: {
      slug: "is-taiwan-expensive",
      eyebrow: "Taiwan cost check",
      h1: "Is Taiwan Expensive in 2026? A realistic answer",
      introQuestion:
        "Taiwan is often good value, but Taipei, private apartments, and frequent trips around the island can make it feel expensive.",
      introAnswer:
        "Use this breakdown to test whether your Taiwan plan is safe or starting to stretch.",
      monthlyLabel: "Months",
      breakdownTitle: "Taiwan cost pressure points",
      breakdownIntro:
        "Daily life is efficient when food and transport stay local. The budget rises with Taipei rent, imported products, cafes, and HSR travel.",
      costs: [
        {
          label: "Housing",
          low: 550,
          high: 1200,
          note: "Taipei and short-term rentals cost more. Smaller cities can reduce the base.",
        },
        {
          label: "Food",
          low: 300,
          high: 600,
          note: "Local meals are strong value. Cafes, brunch, and western food change the total.",
        },
        {
          label: "Transport",
          low: 50,
          high: 180,
          note: "City transport is cheap; HSR, scooters, and weekend trains need margin.",
        },
        {
          label: "Lifestyle",
          low: 200,
          high: 500,
          note: "Cafes, gyms, coworking, nightlife, hikes, and short trips are the flexible costs.",
        },
      ],
      simulatorTitle: "Test your Taiwan budget",
      simulatorIntro:
        "Adjust the categories and margin to see if Taiwan is expensive for your actual plan.",
      realityTitle: "Reality check",
      realityText:
        "Taiwan is rarely expensive because of daily food or metro rides. It becomes expensive through housing, imported habits, and regular intercity travel.",
      ctaTitle: "Check your plan before booking",
      ctaText:
        "Tripilot helps you turn a rough Taiwan estimate into a live budget you can compare with real spending.",
      ctaLabel: "Simulate your trip now",
      relatedTitle: "Related budget guides",
      faq: [
        {
          question: "Is Taipei much more expensive than the rest of Taiwan?",
          answer:
            "Yes, especially for rent. Food and transport stay manageable, but housing changes the monthly total.",
        },
        {
          question: "Is Taiwan expensive for food?",
          answer:
            "Not if you eat locally. Cafes, brunch, delivery, and imported food are what raise the average.",
        },
        {
          question: "What budget mistake is common?",
          answer:
            "Forgetting weekend travel and HSR. Those trips can be the difference between safe and tight.",
        },
      ],
      es: {
        eyebrow: "Chequeo de coste de Taiwán",
        h1: "¿Taiwán es caro en 2026? Una respuesta realista",
        introQuestion:
          "Taiwán suele tener buen valor, pero Taipei, pisos privados y viajes frecuentes por la isla pueden encarecerlo.",
        introAnswer:
          "Usa este desglose para comprobar si tu plan está seguro o empieza a estirarse.",
        monthlyLabel: "Meses",
        breakdownTitle: "Puntos que encarecen Taiwán",
        breakdownIntro:
          "La vida diaria es eficiente con comida y transporte local. El presupuesto sube con alquiler en Taipei, productos importados, cafés y HSR.",
        costs: [
          {
            label: "Vivienda",
            low: 550,
            high: 1200,
            note: "Taipei y alquiler corto cuestan más. Ciudades medianas bajan la base.",
          },
          {
            label: "Comida",
            low: 300,
            high: 600,
            note: "La comida local tiene buen valor. Cafés, brunch y comida occidental cambian el total.",
          },
          {
            label: "Transporte",
            low: 50,
            high: 180,
            note: "Moverse por ciudad es barato; HSR, scooter y trenes de finde necesitan margen.",
          },
          {
            label: "Estilo de vida",
            low: 200,
            high: 500,
            note: "Cafés, gimnasio, coworking, noche, rutas y viajes cortos son los costes flexibles.",
          },
        ],
        simulatorTitle: "Prueba tu presupuesto de Taiwán",
        simulatorIntro:
          "Ajusta categorías y margen para ver si Taiwán es caro en tu plan real.",
        realityTitle: "Comprobación realista",
        realityText:
          "Taiwán rara vez es caro por comida diaria o metro. Se encarece por vivienda, hábitos importados y viajes entre ciudades.",
        ctaTitle: "Comprueba tu plan antes de reservar",
        ctaText:
          "Tripilot convierte una estimación de Taiwán en un presupuesto vivo que puedes comparar con gasto real.",
        ctaLabel: "Simula tu viaje ahora",
        relatedTitle: "Guías de presupuesto relacionadas",
        faq: [
          {
            question: "¿Taipei es mucho más caro que el resto de Taiwán?",
            answer:
              "Sí, sobre todo en alquiler. Comida y transporte siguen manejables, pero vivienda cambia el total.",
          },
          {
            question: "¿Taiwán es caro para comer?",
            answer:
              "No si comes local. Cafés, brunch, delivery y comida importada elevan el promedio.",
          },
          {
            question: "¿Qué error de presupuesto es común?",
            answer:
              "Olvidar HSR y escapadas. Esos viajes pueden cambiar seguro por ajustado.",
          },
        ],
      },
      defaultMonths: 1,
      defaultTravelers: 1,
      defaultBuffer: 15,
    },
  },
  {
    metadata: {
      en: {
        title: "Colombia 1 Month Budget 2026 - Travel Budget Calculator",
        description:
          "Plan a realistic one month Colombia budget for accommodation, food, transport, activities, and safety margin with Tripilot.",
      },
      es: {
        title: "Presupuesto Colombia 1 mes 2026 - Calculadora de viaje",
        description:
          "Planifica un mes en Colombia con alojamiento, comida, transporte, actividades y margen.",
      },
    },
    guide: {
      slug: "budget-colombia-1-month",
      eyebrow: "Colombia budget guide",
      h1: "Budget for Colombia for 1 Month (2026): What will it cost?",
      introQuestion:
        "Colombia can be affordable, but Medellin, Cartagena, flights, tours, and nightlife can change the monthly number fast.",
      introAnswer:
        "Use this baseline to test your route across cities, coast, coffee region, and safety margin.",
      monthlyLabel: "Months",
      breakdownTitle: "One month costs in Colombia",
      breakdownIntro:
        "Local food and buses help. Internal flights, popular neighborhoods, tours, and coastal destinations are the main swing costs.",
      costs: [
        {
          label: "Accommodation",
          low: 350,
          high: 850,
          note: "Hostels and simple rooms stay low. Cartagena, El Poblado, and private apartments raise the range.",
        },
        {
          label: "Food",
          low: 220,
          high: 450,
          note: "Menú del día and local meals are efficient. Cafés, brunch, and nightlife change the daily average.",
        },
        {
          label: "Transport",
          low: 120,
          high: 350,
          note: "Buses are cheaper; internal flights and airport transfers need a separate allowance.",
        },
        {
          label: "Activities",
          low: 200,
          high: 500,
          note: "Tours, coffee region trips, Caribbean islands, museums, and nightlife create most variation.",
        },
      ],
      simulatorTitle: "Try your own Colombia month budget",
      simulatorIntro:
        "Adjust accommodation, food, transport, activities, travelers, and margin to test your Colombia route.",
      realityTitle: "Reality check",
      realityText:
        "Colombia stays affordable when you move slowly. The budget rises with internal flights, Cartagena, tours, and frequent nights out.",
      ctaTitle: "Check the route before you go",
      ctaText:
        "Tripilot helps you simulate Colombia first, then compare the estimate with bookings and real expenses.",
      ctaLabel: "Simulate your trip now",
      relatedTitle: "Related budget guides",
      faq: [
        {
          question: "How much do I need for one month in Colombia?",
          answer:
            "A lean month can sit near 900-1300 EUR before long-haul flights. A comfortable route often lands around 1500-2400 EUR.",
        },
        {
          question: "Is Cartagena more expensive?",
          answer:
            "Usually yes. Accommodation, restaurants, taxis, and tours are often higher than inland cities.",
        },
        {
          question: "Should I include domestic flights?",
          answer:
            "Yes if your route crosses long distances. They are often the difference between a realistic and tight budget.",
        },
      ],
      es: {
        eyebrow: "Guía de presupuesto de Colombia",
        h1: "Presupuesto para Colombia durante 1 mes (2026): ¿cuánto cuesta?",
        introQuestion:
          "Colombia puede ser asequible, pero Medellín, Cartagena, vuelos, tours y noche cambian rápido el total.",
        introAnswer:
          "Usa esta base para probar tu ruta entre ciudades, costa, eje cafetero y margen.",
        monthlyLabel: "Meses",
        breakdownTitle: "Costes de un mes en Colombia",
        breakdownIntro:
          "Comida local y buses ayudan. Vuelos internos, barrios populares, tours y costa son la parte variable.",
        costs: [
          {
            label: "Alojamiento",
            low: 350,
            high: 850,
            note: "Hostels y habitaciones sencillas bajan el coste. Cartagena, El Poblado y pisos privados suben el rango.",
          },
          {
            label: "Comida",
            low: 220,
            high: 450,
            note: "Menú del día y comida local son eficientes. Cafés, brunch y noche cambian el promedio.",
          },
          {
            label: "Transporte",
            low: 120,
            high: 350,
            note: "Los buses son más baratos; vuelos internos y aeropuertos necesitan partida propia.",
          },
          {
            label: "Actividades",
            low: 200,
            high: 500,
            note: "Tours, eje cafetero, islas, museos y vida nocturna crean la variación.",
          },
        ],
        simulatorTitle: "Prueba tu presupuesto mensual para Colombia",
        simulatorIntro:
          "Ajusta alojamiento, comida, transporte, actividades, viajeros y margen para probar tu ruta.",
        realityTitle: "Comprobación realista",
        realityText:
          "Colombia se mantiene asequible si te mueves despacio. Sube con vuelos internos, Cartagena, tours y salidas frecuentes.",
        ctaTitle: "Comprueba la ruta antes de ir",
        ctaText:
          "Tripilot te ayuda a simular Colombia primero y comparar luego con reservas y gastos reales.",
        ctaLabel: "Simula tu viaje ahora",
        relatedTitle: "Guías de presupuesto relacionadas",
        faq: [
          {
            question: "¿Cuánto necesito para un mes en Colombia?",
            answer:
              "Un mes ajustado puede estar en 900-1300 EUR sin vuelos largos. Una ruta cómoda suele ir a 1500-2400 EUR.",
          },
          {
            question: "¿Cartagena es más cara?",
            answer:
              "Normalmente sí. Alojamiento, restaurantes, taxis y tours suelen ser más altos que en ciudades interiores.",
          },
          {
            question: "¿Incluyo vuelos internos?",
            answer:
              "Si cruzas distancias largas, sí. Suelen marcar la diferencia entre presupuesto realista y ajustado.",
          },
        ],
      },
      defaultMonths: 1,
      defaultTravelers: 1,
      defaultBuffer: 15,
    },
  },
  {
    metadata: {
      en: {
        title: "Is Bali Expensive in 2026? Travel Budget Calculator",
        description:
          "Find out whether Bali is expensive for your style. Estimate villas, food, scooter, coworking, activities, and margin with Tripilot.",
      },
      es: {
        title: "¿Bali es caro en 2026? Calculadora de presupuesto",
        description:
          "Comprueba si Bali es caro para tu estilo con villas, comida, scooter, coworking, actividades y margen.",
      },
    },
    guide: {
      slug: "is-bali-expensive",
      eyebrow: "Bali cost check",
      h1: "Is Bali Expensive in 2026? The realistic answer",
      introQuestion:
        "Bali can be cheap or surprisingly expensive depending on whether your trip is local routine, villa life, or social nomad mode.",
      introAnswer:
        "Use the ranges below to see what changes the number, then run your own Bali simulation.",
      monthlyLabel: "Months",
      breakdownTitle: "Where Bali gets expensive",
      breakdownIntro:
        "Local warungs and scooters help. Villas, Canggu/Uluwatu, coworking, cafes, gyms, and weekend trips drive the budget up.",
      costs: [
        {
          label: "Accommodation",
          low: 550,
          high: 1400,
          note: "Guesthouses can be reasonable. Villas, pool rooms, and prime Canggu/Uluwatu locations raise the base.",
        },
        {
          label: "Food",
          low: 300,
          high: 650,
          note: "Warungs are cheap. Western cafes, smoothie bowls, delivery, and nights out change the average.",
        },
        {
          label: "Scooter/transport",
          low: 80,
          high: 220,
          note: "Scooter rental is manageable. Drivers, airport transfers, and island hops need margin.",
        },
        {
          label: "Lifestyle",
          low: 250,
          high: 700,
          note: "Coworking, gyms, yoga, surf, beach clubs, diving, and trips create most variation.",
        },
      ],
      simulatorTitle: "Test your Bali budget",
      simulatorIntro:
        "Adjust accommodation, food, transport, lifestyle, travelers, and margin to see if Bali is expensive for you.",
      realityTitle: "Reality check",
      realityText:
        "Bali is not expensive because of basics. It gets expensive when the trip becomes villas, cafes, gyms, beach clubs, and constant movement.",
      ctaTitle: "Know before the villa booking",
      ctaText:
        "Tripilot helps you simulate Bali first, then compare the plan with real reservations and expenses.",
      ctaLabel: "Simulate your trip now",
      relatedTitle: "Related budget guides",
      faq: [
        {
          question: "Is Bali still cheap?",
          answer:
            "Basic Bali can be affordable. Popular areas and social nomad routines are no longer cheap.",
        },
        {
          question: "Can I live in Bali on 1000 EUR a month?",
          answer:
            "Possible with modest housing and local food, but tight in Canggu or Uluwatu with coworking, cafes, and nightlife.",
        },
        {
          question: "What is the biggest budget trap?",
          answer:
            "Accommodation and lifestyle stacking: villa, cafe, gym, coworking, beach clubs, and drivers all at once.",
        },
      ],
      es: {
        eyebrow: "Chequeo de coste de Bali",
        h1: "¿Bali es caro en 2026? La respuesta realista",
        introQuestion:
          "Bali puede ser barato o sorprendentemente caro según si haces vida local, vida de villa o modo nómada social.",
        introAnswer:
          "Usa estos rangos para ver qué cambia el número y simula después tu propio plan.",
        monthlyLabel: "Meses",
        breakdownTitle: "Dónde se encarece Bali",
        breakdownIntro:
          "Warungs y scooter ayudan. Villas, Canggu/Uluwatu, coworking, cafés, gimnasio y escapadas suben el presupuesto.",
        costs: [
          {
            label: "Alojamiento",
            low: 550,
            high: 1400,
            note: "Guesthouses pueden ser razonables. Villas, piscina y zonas prime suben la base.",
          },
          {
            label: "Comida",
            low: 300,
            high: 650,
            note: "Warungs son baratos. Cafés occidentales, smoothie bowls, delivery y noche cambian el promedio.",
          },
          {
            label: "Scooter/transporte",
            low: 80,
            high: 220,
            note: "Alquiler de scooter es manejable. Conductores, aeropuerto y saltos de isla necesitan margen.",
          },
          {
            label: "Estilo de vida",
            low: 250,
            high: 700,
            note: "Coworking, gimnasio, yoga, surf, clubes de playa, buceo y excursiones crean variación.",
          },
        ],
        simulatorTitle: "Prueba tu presupuesto para Bali",
        simulatorIntro:
          "Ajusta alojamiento, comida, transporte, estilo de vida, viajeros y margen para ver si Bali es caro para ti.",
        realityTitle: "Comprobación realista",
        realityText:
          "Bali no es caro por lo básico. Se encarece con villas, cafés, gimnasios, clubes de playa y movimiento constante.",
        ctaTitle: "Compruébalo antes de reservar villa",
        ctaText:
          "Tripilot te ayuda a simular Bali primero y comparar luego con reservas y gastos reales.",
        ctaLabel: "Simula tu viaje ahora",
        relatedTitle: "Guías de presupuesto relacionadas",
        faq: [
          {
            question: "¿Bali sigue siendo barato?",
            answer:
              "El Bali básico puede ser asequible. Las zonas populares y la rutina nómada social ya no son baratas.",
          },
          {
            question: "¿Puedo vivir en Bali con 1000 EUR al mes?",
            answer:
              "Es posible con vivienda modesta y comida local, pero justo en Canggu o Uluwatu con coworking, cafés y noche.",
          },
          {
            question: "¿Cuál es la trampa principal?",
            answer:
              "Apilar estilo de vida: villa, café, gimnasio, coworking, clubes de playa y conductores a la vez.",
          },
        ],
      },
      defaultMonths: 1,
      defaultTravelers: 1,
      defaultBuffer: 15,
    },
  }
);

const seoGuideEntryBySlug = new Map(
  seoGuideEntries.map((entry) => [entry.guide.slug, entry])
);

export function getDynamicSeoGuideEntry(canonicalSlug: string) {
  return seoGuideEntryBySlug.get(canonicalSlug) ?? null;
}

export function getDynamicSeoGuideEntryByLocalizedSlug(
  locale: SeoLocale,
  localizedSlug: string
) {
  const canonicalSlug = getSeoGuideCanonicalSlugFromPath(
    `/${locale}/${localizedSlug}`
  );

  return canonicalSlug ? getDynamicSeoGuideEntry(canonicalSlug) : null;
}
