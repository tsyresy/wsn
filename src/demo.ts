import { DEFAULT_SETTINGS, journeyInput, newParcel, type Parcel } from './domain';

export function demoParcels(): Parcel[] {
  const now = Date.now();
  const hoursAgo = (hours: number) => journeyInput(now - hours * 3600000);
  return [
    {...newParcel(DEFAULT_SETTINGS),name:'Écran de démonstration',details:'Exemple fictif · matériel de bureau',priceRmb:480,measure:0.095,status:'Vers Madagascar',paidAt:hoursAgo(24*30),warehouseAt:hoursAgo(24*27),departedAt:hoursAgo(24*20),tracking:'EX-DEMO-001',orderReference:'EX-001',salePrice:1100000,supplier:'1688'},
    {...newParcel(DEFAULT_SETTINGS),name:'Chargeur rapide',details:'USB-C · charge rapide',priceRmb:9.8,measure:0.1,modeId:'air-express',status:'À l’entrepôt',paidAt:hoursAgo(24*10),warehouseAt:hoursAgo(24*7.5),tracking:'EX-DEMO-002',orderReference:'EX-002',salePrice:35000,supplier:'Taobao'},
    {...newParcel(DEFAULT_SETTINGS),name:'Powerbank',details:'Accessoire · transport batterie',priceRmb:45,measure:0.4,modeId:'air-battery',status:'Payé',paidAt:hoursAgo(30),orderReference:'EX-003',salePrice:150000,purpose:'client',customer:'Client exemple'},
    {...newParcel(DEFAULT_SETTINGS),name:'Câble HDMI',details:'Accessoire vidéo',priceRmb:15,measure:0.01,status:'À acheter',salePrice:75000},
    {...newParcel(DEFAULT_SETTINGS),name:'Support de téléphone',details:'Commande en préparation',priceRmb:12,measure:0.15,modeId:'air-express',status:'Payé',paidAt:hoursAgo(2),orderReference:'EX-004',salePrice:55000},
  ];
}
