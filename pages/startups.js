import { useEffect } from 'react';
import { useRouter } from 'next/router';
export default function StartupsRedirectPage() {
const router = useRouter();
useEffect(() => {
router.replace('/micro?view=startups');
}, [router]);
return null;
}