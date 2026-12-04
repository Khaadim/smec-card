import { getSite, validityShort } from '@/lib/settings';
import Form from './Form';

export const metadata = { title: 'Demander ma carte – SMEC' };

export default async function Inscription() {
  const site = await getSite();
  return <Form prices={{ professional: site.price, student: site.priceStudent }} validity={validityShort(site)} />;
}
