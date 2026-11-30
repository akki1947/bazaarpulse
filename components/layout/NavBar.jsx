import { useRouter } from 'next/router';
import Link from 'next/link';

const TABS = [
  { href:'/',            en:'News',          hi:'समाचार'       },
  { href:'/macro',       en:'Macro',         hi:'मैक्रो'        },
  { href:'/micro',       en:'Micro',         hi:'माइक्रो'       },
  { href:'/ipo',         en:'IPO',           hi:'आईपीओ'         },
  { href:'/government',  en:'Govt & Policy', hi:'सरकार'        },
  { href:'/elections',   en:'Elections',     hi:'चुनाव परिणाम'   },
  { href:'/world-leaders',en:'World Leaders',hi:'विश्व नेता'    },
  { href:'/warzone',     en:'War Zone',      hi:'युद्ध क्षेत्र'  },
  { href:'/ai',          en:'AI & ML',       hi:'एआई'          },
  { href:'/knowledge',   en:'Knowledge',     hi:'ज्ञान'         },
  { href:'/utilities',   en:'Utilities',     hi:'उपकरण'        },
  { href:'/research',    en:'Research Report',hi:'शोध रिपोर्ट'   },
];

export default function NavBar({ lang='en' }) {
  const { pathname } = useRouter();
  const active = (href) => href==='/' ? pathname==='/' : pathname.startsWith(href);
  return (
    <nav className="navbar">
      {TABS.map(t => (
        <Link key={t.href} href={t.href} className={`nav-tab ${active(t.href)?'active':''}`}>
          {lang==='hi' ? t.hi : t.en}
        </Link>
      ))}
    </nav>
  );
}
