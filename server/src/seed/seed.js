// OWNER: Person 3
import 'dotenv/config';
import mongoose from 'mongoose';
import Bin from '../models/Bin.js';
import Truck from '../models/Truck.js';
import DumpYard from '../models/DumpYard.js';

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/safairoute';

function daysAgo(days) {
  const date = new Date();
  date.setHours(date.getHours() - days * 24);
  return date;
}

const dumpYards = [
  { name: 'Deonar Dumping Ground', lat: 19.0558, lng: 72.9272 },
  { name: 'Kanjurmarg Dumping Ground', lat: 19.1243, lng: 72.9482 },
];

const trucks = [
  {
    name: 'MH-01-SR-101 (Byculla)',
    capacityKg: 2500,
    loadKg: 0,
    lat: 18.9795,
    lng: 72.8365,
    status: 'idle',
    kmPerLitre: 4.5,
  },
  {
    name: 'MH-01-SR-102 (Dadar)',
    capacityKg: 3000,
    loadKg: 0,
    lat: 19.0195,
    lng: 72.8465,
    status: 'idle',
    kmPerLitre: 4.0,
  },
  {
    name: 'MH-02-SR-201 (Andheri)',
    capacityKg: 3500,
    loadKg: 0,
    lat: 19.1185,
    lng: 72.8520,
    status: 'idle',
    kmPerLitre: 3.8,
  },
  {
    name: 'MH-02-SR-202 (Malad)',
    capacityKg: 2000,
    loadKg: 0,
    lat: 19.1865,
    lng: 72.8485,
    status: 'idle',
    kmPerLitre: 5.0,
  },
];

const bins = [
  // Byculla (10 bins on land)
  { name: 'Byculla Vegetable Market Gate', area: 'Byculla', type: 'market', lat: 18.9768, lng: 72.8336, capacityKg: 600, fillPct: 92, lastCollectedAt: daysAgo(2) },
  { name: 'J.J. Hospital Gate 2', area: 'Byculla', type: 'hospital', lat: 18.9632, lng: 72.8337, capacityKg: 500, fillPct: 74, lastCollectedAt: daysAgo(2) },
  { name: 'Rani Baug North Entrance', area: 'Byculla', type: 'residential', lat: 18.9794, lng: 72.8371, capacityKg: 450, fillPct: 38, lastCollectedAt: daysAgo(1) },
  { name: 'Clare Road Junction', area: 'Byculla', type: 'commercial', lat: 18.9721, lng: 72.8304, capacityKg: 500, fillPct: 64, lastCollectedAt: daysAgo(1.5) },
  { name: 'Mazgaon Circle', area: 'Byculla', type: 'residential', lat: 18.9698, lng: 72.8415, capacityKg: 400, fillPct: 45, lastCollectedAt: daysAgo(1) },
  { name: 'Nagpada Police Chowki', area: 'Byculla', type: 'commercial', lat: 18.9665, lng: 72.8286, capacityKg: 500, fillPct: 84, lastCollectedAt: daysAgo(2.2) },
  { name: 'Agripada Station Road', area: 'Byculla', type: 'residential', lat: 18.9752, lng: 72.8278, capacityKg: 450, fillPct: 55, lastCollectedAt: daysAgo(1.5) },
  { name: 'Byculla East Railway Bridge', area: 'Byculla', type: 'commercial', lat: 18.9764, lng: 72.8355, capacityKg: 550, fillPct: 81, lastCollectedAt: daysAgo(2) },
  { name: 'Masina Hospital Corner', area: 'Byculla', type: 'hospital', lat: 18.9742, lng: 72.8396, capacityKg: 500, fillPct: 48, lastCollectedAt: daysAgo(1) },
  { name: 'Reay Road West Chowk', area: 'Byculla', type: 'market', lat: 18.9786, lng: 72.8432, capacityKg: 600, fillPct: 88, lastCollectedAt: daysAgo(1.8) },

  // Dadar (10 bins on land)
  { name: 'Dadar Flower Market', area: 'Dadar', type: 'market', lat: 19.0183, lng: 72.8431, capacityKg: 650, fillPct: 95, lastCollectedAt: daysAgo(2) },
  { name: 'Kabutar Khana Plaza', area: 'Dadar', type: 'commercial', lat: 19.0196, lng: 72.8418, capacityKg: 550, fillPct: 76, lastCollectedAt: daysAgo(1.8) },
  { name: 'Shivaji Park East Lane', area: 'Dadar', type: 'residential', lat: 19.0265, lng: 72.8394, capacityKg: 450, fillPct: 32, lastCollectedAt: daysAgo(1) },
  { name: 'Dadar TT Circle', area: 'Dadar', type: 'commercial', lat: 19.0179, lng: 72.8482, capacityKg: 500, fillPct: 83, lastCollectedAt: daysAgo(2) },
  { name: 'Hindu Colony Lane 4', area: 'Dadar', type: 'residential', lat: 19.0218, lng: 72.8474, capacityKg: 400, fillPct: 42, lastCollectedAt: daysAgo(1.2) },
  { name: 'Shushrusha Hospital Gate', area: 'Dadar', type: 'hospital', lat: 19.0241, lng: 72.8386, capacityKg: 500, fillPct: 62, lastCollectedAt: daysAgo(1.7) },
  { name: 'Prabhadevi Temple Road', area: 'Dadar', type: 'commercial', lat: 19.0169, lng: 72.8321, capacityKg: 500, fillPct: 69, lastCollectedAt: daysAgo(1.6) },
  { name: 'Naigaon Cross Road', area: 'Dadar', type: 'residential', lat: 19.0148, lng: 72.8498, capacityKg: 450, fillPct: 28, lastCollectedAt: daysAgo(0.8) },
  { name: 'Plaza Cinema Market', area: 'Dadar', type: 'market', lat: 19.0226, lng: 72.8409, capacityKg: 600, fillPct: 86, lastCollectedAt: daysAgo(1.9) },
  { name: 'KEM Hospital East Gate', area: 'Dadar', type: 'hospital', lat: 19.0034, lng: 72.8421, capacityKg: 550, fillPct: 58, lastCollectedAt: daysAgo(1.5) },

  // Andheri (10 bins on land)
  { name: 'Andheri Station Market West', area: 'Andheri', type: 'market', lat: 19.1194, lng: 72.8458, capacityKg: 650, fillPct: 91, lastCollectedAt: daysAgo(2) },
  { name: 'Cooper Hospital Juhu Gate', area: 'Andheri', type: 'hospital', lat: 19.1082, lng: 72.8369, capacityKg: 550, fillPct: 72, lastCollectedAt: daysAgo(2) },
  { name: 'Azad Nagar Metro Chowk', area: 'Andheri', type: 'residential', lat: 19.1269, lng: 72.8388, capacityKg: 450, fillPct: 44, lastCollectedAt: daysAgo(1.2) },
  { name: 'DN Nagar Market Road', area: 'Andheri', type: 'market', lat: 19.1241, lng: 72.8342, capacityKg: 600, fillPct: 82, lastCollectedAt: daysAgo(1.7) },
  { name: 'Lokhandwala Back Road', area: 'Andheri', type: 'residential', lat: 19.1415, lng: 72.8286, capacityKg: 500, fillPct: 36, lastCollectedAt: daysAgo(1) },
  { name: 'Kokilaben Hospital Gate', area: 'Andheri', type: 'hospital', lat: 19.1312, lng: 72.8258, capacityKg: 550, fillPct: 65, lastCollectedAt: daysAgo(1.8) },
  { name: 'Chakala Metro Junction', area: 'Andheri', type: 'commercial', lat: 19.1112, lng: 72.8614, capacityKg: 550, fillPct: 78, lastCollectedAt: daysAgo(1.9) },
  { name: 'MIDC Marol Depot Road', area: 'Andheri', type: 'commercial', lat: 19.1154, lng: 72.8778, capacityKg: 600, fillPct: 87, lastCollectedAt: daysAgo(2.2) },
  { name: 'SEEPZ Main Gate', area: 'Andheri', type: 'commercial', lat: 19.1261, lng: 72.8749, capacityKg: 550, fillPct: 53, lastCollectedAt: daysAgo(1.3) },
  { name: 'Saki Naka Junction', area: 'Andheri', type: 'market', lat: 19.1045, lng: 72.8878, capacityKg: 600, fillPct: 90, lastCollectedAt: daysAgo(2) },

  // Malad (10 bins on land)
  { name: 'Malad Station Sabzi Mandi', area: 'Malad', type: 'market', lat: 19.1871, lng: 72.8468, capacityKg: 650, fillPct: 94, lastCollectedAt: daysAgo(2.1) },
  { name: 'Lifeline Hospital Malad', area: 'Malad', type: 'hospital', lat: 19.1859, lng: 72.8492, capacityKg: 500, fillPct: 49, lastCollectedAt: daysAgo(1.3) },
  { name: 'Mindspace Business Park', area: 'Malad', type: 'commercial', lat: 19.1764, lng: 72.8358, capacityKg: 600, fillPct: 71, lastCollectedAt: daysAgo(1.8) },
  { name: 'Orlem Church Chowk', area: 'Malad', type: 'residential', lat: 19.1912, lng: 72.8389, capacityKg: 450, fillPct: 35, lastCollectedAt: daysAgo(1) },
  { name: 'Evershine Nagar Garden', area: 'Malad', type: 'residential', lat: 19.1889, lng: 72.8352, capacityKg: 450, fillPct: 60, lastCollectedAt: daysAgo(2) },
  { name: 'Infiniti Mall Link Road', area: 'Malad', type: 'commercial', lat: 19.1847, lng: 72.8351, capacityKg: 550, fillPct: 85, lastCollectedAt: daysAgo(2.1) },
  { name: 'Liberty Garden Road', area: 'Malad', type: 'residential', lat: 19.1931, lng: 72.8428, capacityKg: 400, fillPct: 27, lastCollectedAt: daysAgo(0.9) },
  { name: 'Kurar Village East', area: 'Malad', type: 'residential', lat: 19.1884, lng: 72.8592, capacityKg: 500, fillPct: 79, lastCollectedAt: daysAgo(2.4) },
  { name: 'Rani Sati Marg Market', area: 'Malad', type: 'market', lat: 19.1832, lng: 72.8539, capacityKg: 600, fillPct: 81, lastCollectedAt: daysAgo(1.6) },
  { name: 'Dindoshi Bus Depot', area: 'Malad', type: 'commercial', lat: 19.1761, lng: 72.8641, capacityKg: 550, fillPct: 66, lastCollectedAt: daysAgo(1.6) },
];

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log(`Seeding database at ${MONGO_URI}...`);

    await DumpYard.bulkWrite(
      dumpYards.map((yard) => ({
        updateOne: {
          filter: { name: yard.name },
          update: { $set: yard },
          upsert: true,
        },
      }))
    );

    await Truck.bulkWrite(
      trucks.map((truck) => ({
        updateOne: {
          filter: { name: truck.name },
          update: { $set: truck },
          upsert: true,
        },
      }))
    );

    await Bin.bulkWrite(
      bins.map((bin) => ({
        updateOne: {
          filter: { name: bin.name },
          update: { $set: bin },
          upsert: true,
        },
      }))
    );

    const [binCount, truckCount, dumpCount] = await Promise.all([
      Bin.countDocuments(),
      Truck.countDocuments(),
      DumpYard.countDocuments(),
    ]);

    console.log(`Seed complete: ${binCount} bins, ${truckCount} trucks, ${dumpCount} dump yards.`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Seed failed:', err);
    process.exit(1);
  }
}

seed();

