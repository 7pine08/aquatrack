import {
  collection,
  doc,
  getDocs,
  setDoc,
  deleteDoc,
  writeBatch,
} from "firebase/firestore";
import { db } from "./firebase";
import { Aquarium, INITIAL_DATA } from "../data";

const STORAGE_KEY = "aquatrack_data";

function userAquariumsCol(uid: string) {
  return collection(db, "users", uid, "aquariums");
}

export async function initializeUserAquariums(uid: string): Promise<Aquarium[]> {
  const colRef = userAquariumsCol(uid);
  const snapshot = await getDocs(colRef);

  if (!snapshot.empty) {
    const tanks = snapshot.docs.map((d) => d.data() as Aquarium);
    return tanks.sort((a, b) => (a.createdAt ?? 0) - (b.createdAt ?? 0));
  }

  const savedLocal = localStorage.getItem(STORAGE_KEY);
  const seedTanks: Aquarium[] = savedLocal
    ? JSON.parse(savedLocal)
    : [
        {
          id: "default",
          name: "5 gallon (Guppies)",
          createdAt: Date.now(),
          data: INITIAL_DATA,
        },
      ];

  const batch = writeBatch(db);
  for (const tank of seedTanks) {
    batch.set(doc(colRef, tank.id), tank);
  }
  await batch.commit();

  if (savedLocal) {
    localStorage.removeItem(STORAGE_KEY);
  }

  return seedTanks;
}

export async function saveAquarium(uid: string, aquarium: Aquarium): Promise<void> {
  await setDoc(doc(userAquariumsCol(uid), aquarium.id), aquarium);
}

export async function removeAquarium(uid: string, aquariumId: string): Promise<void> {
  await deleteDoc(doc(userAquariumsCol(uid), aquariumId));
}
