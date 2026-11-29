import ShopAuthGuard from "@/components/ShopAuthGuard";
import Overview from "@/components/Overview";
export default function Page() {
  return (
    <ShopAuthGuard>
      <Overview analytics />
    </ShopAuthGuard>
  );
}
