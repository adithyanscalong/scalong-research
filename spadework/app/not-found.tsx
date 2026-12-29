import Link from "next/link";
export default function NotFound() {
  return <div className="wrap page"><h1>Nothing at this address</h1><p className="lede">The entry may have been renamed or merged into another.</p><p><Link className="button" href="/">See all opportunities</Link></p></div>;
}
