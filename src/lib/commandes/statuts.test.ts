import { describe, expect, it } from "vitest";
import {
  STATUTS_COMMANDE,
  ETAPES_CLIENT_DISTANCE,
  commandeTermineePourClient,
  etapesClient,
  attentePaiement,
  erreurAvantPreparation,
  peutDemarrerPreparation,
  estPayee,
  estTerminee,
  peutEncaisserCash,
  statutPaiementInitial,
  transitionAutorisee,
} from "./statuts";

describe("transitions de statut de commande", () => {
  it("suit le flux normal : nouvelle → en préparation → prête → servie", () => {
    expect(transitionAutorisee("nouvelle", "en_preparation")).toBe(true);
    expect(transitionAutorisee("en_preparation", "prete")).toBe(true);
    expect(transitionAutorisee("prete", "servie")).toBe(true);
  });

  it("permet de sauter la préparation (nouvelle → prête)", () => {
    expect(transitionAutorisee("nouvelle", "prete")).toBe(true);
  });

  it("interdit les retours en arrière", () => {
    expect(transitionAutorisee("prete", "en_preparation")).toBe(false);
    expect(transitionAutorisee("servie", "prete")).toBe(false);
    expect(transitionAutorisee("en_preparation", "nouvelle")).toBe(false);
  });

  it("permet d'annuler tant que la commande n'est pas servie", () => {
    expect(transitionAutorisee("nouvelle", "annulee")).toBe(true);
    expect(transitionAutorisee("en_preparation", "annulee")).toBe(true);
    expect(transitionAutorisee("prete", "annulee")).toBe(true);
    expect(transitionAutorisee("servie", "annulee")).toBe(false);
  });

  it("les statuts terminés sont définitifs", () => {
    for (const vers of STATUTS_COMMANDE) {
      expect(transitionAutorisee("servie", vers)).toBe(false);
      expect(transitionAutorisee("annulee", vers)).toBe(false);
    }
    expect(estTerminee("servie")).toBe(true);
    expect(estTerminee("annulee")).toBe(true);
    expect(estTerminee("prete")).toBe(false);
  });
});

describe("paiement", () => {
  it("détermine le statut de paiement initial selon le mode", () => {
    expect(statutPaiementInitial("cash")).toBe("cash_a_payer");
    expect(statutPaiementInitial("mobile_money")).toBe("mm_en_attente");
  });

  it("sait si une commande est payée", () => {
    expect(estPayee("cash_paye")).toBe(true);
    expect(estPayee("mm_paye")).toBe(true);
    expect(estPayee("cash_a_payer")).toBe(false);
    expect(estPayee("mm_en_attente")).toBe(false);
    expect(estPayee("echoue")).toBe(false);
  });

  it("n'autorise l'encaissement cash que pour un cash non payé et non annulé", () => {
    expect(peutEncaisserCash({ modePaiement: "cash", statutPaiement: "cash_a_payer", statut: "prete" })).toBe(true);
    expect(peutEncaisserCash({ modePaiement: "cash", statutPaiement: "cash_paye", statut: "prete" })).toBe(false);
    expect(peutEncaisserCash({ modePaiement: "cash", statutPaiement: "cash_a_payer", statut: "annulee" })).toBe(false);
    expect(peutEncaisserCash({ modePaiement: "mobile_money", statutPaiement: "mm_en_attente", statut: "prete" })).toBe(false);
  });
});

describe("règle « payer d'abord » (la cuisine ne démarre qu'après paiement)", () => {
  const cashAPayer = { statut: "nouvelle", modePaiement: "cash", statutPaiement: "cash_a_payer" } as const;
  const cashPaye = { statut: "nouvelle", modePaiement: "cash", statutPaiement: "cash_paye" } as const;
  const mmAttente = { statut: "nouvelle", modePaiement: "mobile_money", statutPaiement: "mm_en_attente" } as const;
  const mmEchoue = { statut: "nouvelle", modePaiement: "mobile_money", statutPaiement: "echoue" } as const;
  const mmPaye = { statut: "nouvelle", modePaiement: "mobile_money", statutPaiement: "mm_paye" } as const;

  it("verrouille une commande en espèces tant que le serveur n'a pas encaissé", () => {
    expect(peutDemarrerPreparation(cashAPayer)).toBe(false);
    expect(attentePaiement(cashAPayer)).toBe("cash");
    expect(erreurAvantPreparation(cashAPayer, "en_preparation")).toMatch(/serveur doit d'abord encaisser/);
    expect(erreurAvantPreparation(cashAPayer, "prete")).not.toBeNull();
  });

  it("déverrouille la commande dès que le cash est encaissé", () => {
    expect(peutDemarrerPreparation(cashPaye)).toBe(true);
    expect(attentePaiement(cashPaye)).toBeNull();
    expect(erreurAvantPreparation(cashPaye, "en_preparation")).toBeNull();
  });

  it("verrouille aussi le Mobile Money non confirmé ou échoué", () => {
    expect(attentePaiement(mmAttente)).toBe("mobile_money");
    expect(attentePaiement(mmEchoue)).toBe("echoue");
    expect(peutDemarrerPreparation(mmAttente)).toBe(false);
    expect(peutDemarrerPreparation(mmEchoue)).toBe(false);
    expect(erreurAvantPreparation(mmAttente, "en_preparation")).toMatch(/Mobile Money/);
  });

  it("déverrouille le Mobile Money confirmé", () => {
    expect(peutDemarrerPreparation(mmPaye)).toBe(true);
  });

  it("ne bloque ni l'annulation ni les étapes suivantes d'une commande déjà lancée", () => {
    expect(erreurAvantPreparation(cashAPayer, "annulee")).toBeNull();
    expect(attentePaiement({ statut: "en_preparation", modePaiement: "cash", statutPaiement: "cash_paye" })).toBeNull();
    expect(peutDemarrerPreparation({ statut: "en_preparation", statutPaiement: "cash_paye" })).toBe(false);
  });
});

describe("vocabulaire des commandes à distance et son de fin", () => {
  it("sur place : le serveur arrive à la table", () => {
    expect(etapesClient(false)).not.toBe(ETAPES_CLIENT_DISTANCE);
    expect(etapesClient(false)[2].detail).toContain("votre table");
  });

  it("à distance : « Prête, venez chercher » et remise au comptoir", () => {
    const etapes = etapesClient(true);
    expect(etapes[2].titre).toBe("Prête, venez chercher");
    expect(etapes[2].detail).toContain("comptoir");
    expect(etapes[3].titre).toBe("Remise au comptoir");
    expect(etapes.map((e) => e.statut)).toEqual(["nouvelle", "en_preparation", "prete", "servie"]);
  });

  it("la mélodie du client sonne dès que la commande est prête (ou remise), une seule fois", () => {
    expect(commandeTermineePourClient("prete")).toBe(true);
    expect(commandeTermineePourClient("servie")).toBe(true);
    expect(commandeTermineePourClient("en_preparation")).toBe(false);
    expect(commandeTermineePourClient("nouvelle")).toBe(false);
  });
});
