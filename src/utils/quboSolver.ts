import { getProvinceInfo } from '../data/italyRegionsMap.ts';
import type { Agriturismo } from '../types/lar';

export interface GeoCoord {
  lat: number;
  lng: number;
}

export const STRUCTURE_COORDS: Record<string, GeoCoord> = {
  'agri-podere-sg': { lat: 44.6481, lng: 11.3758 }, // San Giorgio di Piano (BO)
  'agri-corte-querce': { lat: 44.5968, lng: 11.0532 }, // Castelfranco Emilia (MO)
  'agri-valle-reno': { lat: 44.6149, lng: 11.8364 }, // Argenta (FE)
  'agri-vigne-antiche': { lat: 44.2229, lng: 11.7731 }, // Brisighella (RA)
  'agri-podere-taro': { lat: 44.8664, lng: 10.0612 }, // Fidenza (PR)
  'agri-colli-gravel': { lat: 44.8492, lng: 9.8734 }, // Castell'Arquato (PC)
  'agri-langhe-nebbiolo': { lat: 44.6378, lng: 7.9498 }, // La Morra (CN)
  'agri-franciacorta-ulivi': { lat: 45.6001, lng: 9.9721 }, // Erbusco (BS)
  'agri-valdobbiadene-colli': { lat: 45.9016, lng: 11.9977 }, // Valdobbiadene (TV)
  'agri-chianti-cipressi': { lat: 43.4865, lng: 11.3728 }, // Radda in Chianti (SI)
  'agri-murgia-trulli': { lat: 40.7286, lng: 17.578 }, // Ostuni (BR)
  'agri-val-noto-mandorle': { lat: 36.8906, lng: 15.0698 }, // Noto (SR)
};

export function getStructureCoords(agriturismo: Pick<Agriturismo, 'id' | 'province'>): GeoCoord {
  const exact = STRUCTURE_COORDS[agriturismo.id];
  if (exact) return exact;
  const prov = getProvinceInfo(agriturismo.province);
  if (prov) return { lat: prov.lat, lng: prov.lng };
  return { lat: 44.4949, lng: 11.3426 };
}

export function roadDistanceKm(a: GeoCoord, b: GeoCoord): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  const straightKm = 2 * R * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  return Math.round(straightKm * 1.18 * 10) / 10;
}

export interface QuboSolverInput {
  depot: Agriturismo;
  stops: Agriturismo[];
  initialTemp: number;
  coolingRate: number;
  iterations: number;
  penaltyWeight: number;
  prioritizePerishables: boolean;
}

export interface QuboEnergySample {
  step: number;
  temperature: number;
  currentEnergy: number;
  bestEnergy: number;
}

export interface QuboRouteLeg {
  fromName: string;
  toName: string;
  distanceKm: number;
}

export interface QuboSolverOutput {
  qubitCount: number;
  penaltyLambda: number;
  constantOffset: number;
  quboMatrixPreview: number[][];
  bestBitstring: number[];
  feasible: boolean;
  constraintViolations: number;
  bestEnergy: number;
  baselineDistanceKm: number;
  optimizedDistanceKm: number;
  kmSaved: number;
  co2SavedKg: number;
  orderedStops: Agriturismo[];
  legs: QuboRouteLeg[];
  energyHistory: QuboEnergySample[];
}

function buildQuboMatrix(
  depot: Agriturismo,
  stops: Agriturismo[],
  lambda: number,
  prioritizePerishables: boolean
): { matrix: number[][]; constantOffset: number; distMatrix: number[][]; depotDist: number[] } {
  const k = stops.length;
  const n = k * k;
  const matrix: number[][] = Array.from({ length: n }, () => Array<number>(n).fill(0));

  const depotCoord = getStructureCoords(depot);
  const stopCoords = stops.map(getStructureCoords);
  const depotDist = stopCoords.map((c) => roadDistanceKm(depotCoord, c));
  const distMatrix = stopCoords.map((ci, i) =>
    stopCoords.map((cj, j) => (i === j ? 0 : roadDistanceKm(ci, cj)))
  );

  const qubitIdx = (stopIndex: number, stepIndex: number) => stopIndex * k + stepIndex;

  // Vincolo 1: Ogni struttura visitata esattamente una volta: lambda * sum_i (1 - sum_t x_{i,t})^2
  for (let i = 0; i < k; i++) {
    for (let t1 = 0; t1 < k; t1++) {
      const q1 = qubitIdx(i, t1);
      matrix[q1][q1] -= lambda;
      for (let t2 = t1 + 1; t2 < k; t2++) {
        const q2 = qubitIdx(i, t2);
        matrix[q1][q2] += 2 * lambda;
      }
    }
  }

  // Vincolo 2: Esattamente una struttura per ogni passo temporale t: lambda * sum_t (1 - sum_i x_{i,t})^2
  for (let t = 0; t < k; t++) {
    for (let i1 = 0; i1 < k; i1++) {
      const q1 = qubitIdx(i1, t);
      matrix[q1][q1] -= lambda;
      for (let i2 = i1 + 1; i2 < k; i2++) {
        const q2 = qubitIdx(i2, t);
        matrix[q1][q2] += 2 * lambda;
      }
    }
  }

  // Termine obiettivo H_cost: distanze deposito -> passo 0, passo t -> t+1, passo k-1 -> deposito
  for (let i = 0; i < k; i++) {
    const urgencyFactorFirst = prioritizePerishables && i === 0 ? 0.85 : 1;
    matrix[qubitIdx(i, 0)][qubitIdx(i, 0)] += depotDist[i] * urgencyFactorFirst;
    matrix[qubitIdx(i, k - 1)][qubitIdx(i, k - 1)] += depotDist[i];
  }

  for (let t = 0; t < k - 1; t++) {
    for (let i = 0; i < k; i++) {
      for (let j = 0; j < k; j++) {
        if (i === j) continue;
        const q1 = qubitIdx(i, t);
        const q2 = qubitIdx(j, t + 1);
        const weight = distMatrix[i][j];
        if (q1 < q2) {
          matrix[q1][q2] += weight;
        } else {
          matrix[q2][q1] += weight;
        }
      }
    }
  }

  const constantOffset = 2 * k * lambda;
  return { matrix, constantOffset, distMatrix, depotDist };
}

function evaluateQubo(x: number[], matrix: number[][], constantOffset: number): number {
  let energy = constantOffset;
  const n = x.length;
  for (let a = 0; a < n; a++) {
    if (x[a] === 0) continue;
    energy += matrix[a][a];
    for (let b = a + 1; b < n; b++) {
      if (x[b] === 1) {
        energy += matrix[a][b];
      }
    }
  }
  return energy;
}

function countConstraintViolations(x: number[], k: number): number {
  let violations = 0;
  for (let i = 0; i < k; i++) {
    let rowSum = 0;
    for (let t = 0; t < k; t++) {
      rowSum += x[i * k + t];
    }
    if (rowSum !== 1) violations += Math.abs(rowSum - 1);
  }
  for (let t = 0; t < k; t++) {
    let colSum = 0;
    for (let i = 0; i < k; i++) {
      colSum += x[i * k + t];
    }
    if (colSum !== 1) violations += Math.abs(colSum - 1);
  }
  return violations;
}

function decodeBitstringOrder(x: number[], k: number): number[] | null {
  if (countConstraintViolations(x, k) > 0) return null;
  const order: number[] = [];
  for (let t = 0; t < k; t++) {
    for (let i = 0; i < k; i++) {
      if (x[i * k + t] === 1) {
        order.push(i);
        break;
      }
    }
  }
  return order.length === k ? order : null;
}

function computeRouteDistance(order: number[], depotDist: number[], distMatrix: number[][]): number {
  if (order.length === 0) return 0;
  let total = depotDist[order[0]];
  for (let idx = 0; idx < order.length - 1; idx++) {
    total += distMatrix[order[idx]][order[idx + 1]];
  }
  total += depotDist[order[order.length - 1]];
  return Math.round(total * 10) / 10;
}

export function solveQuboSimulatedAnnealing(input: QuboSolverInput): QuboSolverOutput {
  const { depot, stops, initialTemp, coolingRate, iterations, penaltyWeight, prioritizePerishables } = input;
  const k = stops.length;
  const n = k * k;

  const { matrix, constantOffset, distMatrix, depotDist } = buildQuboMatrix(
    depot,
    stops,
    penaltyWeight,
    prioritizePerishables
  );

  // Stato iniziale: permutazione di partenza (ordine naturale 0,1,...,k-1) come bitstring QUBO x_init
  const initialOrder = stops.map((_, idx) => idx);
  const baselineDistanceKm = computeRouteDistance(initialOrder, depotDist, distMatrix);

  const currentX = Array<number>(n).fill(0);
  for (let t = 0; t < k; t++) {
    currentX[initialOrder[t] * k + t] = 1;
  }

  let currentEnergy = evaluateQubo(currentX, matrix, constantOffset);
  let bestX = [...currentX];
  let bestEnergy = currentEnergy;

  const energyHistory: QuboEnergySample[] = [];
  const sampleInterval = Math.max(1, Math.floor(iterations / 45));
  let temperature = Math.max(1, initialTemp);

  for (let step = 0; step < iterations; step++) {
    const candidateX = [...currentX];

    // Esplora lo spazio QUBO alternando flip di singoli qubit (quantum tunneling didattico)
    // e swap di due passi nella matrice di permutazione per convergenza sicura al ground state
    const useSingleQubitFlip = step % 3 === 0 && step < iterations * 0.7;

    if (useSingleQubitFlip) {
      const bitIdx = Math.floor(Math.random() * n);
      candidateX[bitIdx] = candidateX[bitIdx] === 1 ? 0 : 1;
    } else if (countConstraintViolations(currentX, k) === 0 && k >= 2) {
      const t1 = Math.floor(Math.random() * k);
      let t2 = Math.floor(Math.random() * k);
      if (t2 === t1) t2 = (t1 + 1) % k;

      let i1 = 0;
      let i2 = 0;
      for (let i = 0; i < k; i++) {
        if (candidateX[i * k + t1] === 1) i1 = i;
        if (candidateX[i * k + t2] === 1) i2 = i;
      }
      candidateX[i1 * k + t1] = 0;
      candidateX[i2 * k + t2] = 0;
      candidateX[i1 * k + t2] = 1;
      candidateX[i2 * k + t1] = 1;
    } else {
      // Ripristina un bit verso un assegnamento valido
      const randomOrder = [...initialOrder].sort(() => Math.random() - 0.5);
      candidateX.fill(0);
      for (let t = 0; t < k; t++) {
        candidateX[randomOrder[t] * k + t] = 1;
      }
    }

    const candidateEnergy = evaluateQubo(candidateX, matrix, constantOffset);
    const deltaE = candidateEnergy - currentEnergy;

    if (deltaE <= 0 || Math.random() < Math.exp(-deltaE / Math.max(0.05, temperature))) {
      for (let idx = 0; idx < n; idx++) currentX[idx] = candidateX[idx];
      currentEnergy = candidateEnergy;

      if (currentEnergy < bestEnergy) {
        bestEnergy = currentEnergy;
        bestX = [...currentX];
      }
    }

    if (step % sampleInterval === 0 || step === iterations - 1) {
      energyHistory.push({
        step,
        temperature: Math.round(temperature * 100) / 100,
        currentEnergy: Math.round(currentEnergy * 10) / 10,
        bestEnergy: Math.round(bestEnergy * 10) / 10,
      });
    }

    temperature = Math.max(0.05, temperature * coolingRate);
  }

  const violations = countConstraintViolations(bestX, k);
  const decodedIndices = decodeBitstringOrder(bestX, k) ?? initialOrder;
  const orderedStops = decodedIndices.map((idx) => stops[idx]);
  const optimizedDistanceKm = computeRouteDistance(decodedIndices, depotDist, distMatrix);
  const kmSaved = Math.max(0, Math.round((baselineDistanceKm - optimizedDistanceKm) * 10) / 10);
  const co2SavedKg = Math.round(kmSaved * 0.24 * 10) / 10;

  const legs: QuboRouteLeg[] = [];
  if (orderedStops.length > 0) {
    legs.push({
      fromName: depot.name,
      toName: orderedStops[0].name,
      distanceKm: depotDist[decodedIndices[0]],
    });
    for (let idx = 0; idx < orderedStops.length - 1; idx++) {
      legs.push({
        fromName: orderedStops[idx].name,
        toName: orderedStops[idx + 1].name,
        distanceKm: distMatrix[decodedIndices[idx]][decodedIndices[idx + 1]],
      });
    }
    legs.push({
      fromName: orderedStops[orderedStops.length - 1].name,
      toName: depot.name,
      distanceKm: depotDist[decodedIndices[decodedIndices.length - 1]],
    });
  }

  const previewSize = Math.min(8, n);
  const quboMatrixPreview = matrix
    .slice(0, previewSize)
    .map((row) => row.slice(0, previewSize).map((val) => Math.round(val)));

  return {
    qubitCount: n,
    penaltyLambda: penaltyWeight,
    constantOffset,
    quboMatrixPreview,
    bestBitstring: bestX,
    feasible: violations === 0,
    constraintViolations: violations,
    bestEnergy: Math.round(bestEnergy * 10) / 10,
    baselineDistanceKm,
    optimizedDistanceKm,
    kmSaved,
    co2SavedKg,
    orderedStops,
    legs,
    energyHistory,
  };
}
