"use client";

import { useState } from "react";
import { Search, Plus, Package } from "lucide-react";
import ProductCard from "@/components/ProductCard";
import ProductDetailsModal, {
  type ListingAction,
} from "@/components/ProductDetailsModal";
import AddProductModal from "@/components/AddProductModal";
import ShopAuthGuard from "@/components/ShopAuthGuard";
import ShopSidebar from "@/components/ShopSidebar";
import ShopTopbar from "@/components/ShopTopbar";
import Toast from "@/components/Toast";
import BulkDiscountBar from "@/components/BulkDiscountBar";
import SaleForm from "@/components/SaleForm";
import { useMutation, usePaginatedQuery, useQuery } from "convex/react";
import { makeFunctionReference } from "convex/server";
import { getSalePrice, inventory } from "@/lib/inventory";
import { productOptions } from "@/lib/productCategories";

const timeFilters = [
  { label: "Past 14 days", value: "14" },
  { label: "Past 28 days", value: "28" },
  { label: "Past 90 days", value: "90" },
  { label: "Past 365 days", value: "365" },
];

const setListingStatus = makeFunctionReference<
  "mutation",
  { productId: string; status: ListingAction },
  null
>("productEdits:setListingStatus");

function Inventory() {
  const options = useQuery(productOptions, {});
  const categories = ["All Products", ...(options?.categories.map(category => category.label) ?? [])];
  const [selectedCategory, setSelectedCategory] = useState("All Products");
  const [days, setDays] = useState("");
  const [since, setSince] = useState(0);
  const [search, setSearch] = useState("");
  const [outOfStock, setOutOfStock] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedProductId, setSelectedProductId] = useState<string | null>(
    null,
  );
  const [isEditingProduct, setIsEditingProduct] = useState(false);
  const [notice, setNotice] = useState("");
  // Null outside select mode. Kept while searching and filtering, so products can be gathered across views.
  const [picked, setPicked] = useState<string[] | null>(null);
  const [creatingSale, setCreatingSale] = useState(false);
  const togglePicked = (id: string) =>
    setPicked((ids) =>
      ids?.includes(id) ? ids.filter((other) => other !== id) : [...(ids ?? []), id],
    );
  const updateListing = useMutation(setListingStatus);

  const {
    results: visibleProducts,
    status,
    loadMore,
  } = usePaginatedQuery(
    inventory,
    {
      search,
      since,
      outOfStock,
      ...(selectedCategory === "All Products"
        ? {}
        : { category: selectedCategory }),
    },
    { initialNumItems: 32 },
  );
  const selectedProduct = visibleProducts.find(
    (product) => product._id === selectedProductId,
  );

  const handleProductAdded = () => {
    setShowAddModal(false);
  };

  return (
    <div className="flex min-h-screen bg-[#FAFAFA]">
      <ShopSidebar activeItem="products" />
      <div className="min-w-0 flex-1">
        <ShopTopbar
          title="Products"
          description="Manage inventory, pricing and availability."
        >
          <div className="relative hidden md:block">
            <Search
              className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
              size={16}
            />
            <input
              type="text"
              placeholder="Search products"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-64 rounded-lg border border-neutral-200 bg-neutral-50 pl-9 pr-3 text-sm text-neutral-900 outline-none transition placeholder:text-neutral-400 focus:border-[#171717] focus:bg-white focus:ring-3 focus:ring-[#D4D4D4]"
            />
          </div>
          <button
            aria-pressed={picked !== null}
            onClick={() => setPicked(picked ? null : [])}
            className="h-9 rounded-lg border px-4 text-sm font-medium hover:bg-neutral-50"
          >
            {picked ? "Cancel" : "Select"}
          </button>
          <button
            onClick={() => setShowAddModal(true)}
            className="flex h-9 items-center gap-2 rounded-lg bg-[#171717] px-4 text-sm font-medium text-white shadow-sm shadow-black/10 transition hover:bg-[#404040]"
          >
            <Plus size={16} />
            <span>Add</span>
          </button>
        </ShopTopbar>

        {/* Main Content */}
        <main className="p-6">
          {/* Filters */}
          <div className="mb-6 flex items-center justify-between rounded-xl border border-neutral-200 bg-white p-2 shadow-sm">
            <div className="flex min-w-0 items-center gap-1 overflow-x-auto">
              {categories.map((category) => (
                <button
                  key={category}
                  onClick={() => setSelectedCategory(category)}
                  className={`whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    selectedCategory === category
                      ? "bg-[#171717] text-white"
                      : "text-neutral-600 hover:bg-neutral-50 hover:text-[#171717]"
                  }`}
                >
                  {category}
                </button>
              ))}
            </div>

            <div className="ml-3 flex shrink-0 items-center gap-2">
              <button
                aria-pressed={outOfStock}
                onClick={() => setOutOfStock(!outOfStock)}
                className={
                  outOfStock
                    ? "rounded-lg bg-neutral-900 px-3 py-2 text-sm text-white"
                    : "rounded-lg border px-3 py-2 text-sm"
                }
              >
                Out of stock
              </button>
              <select
                aria-label="Product creation date"
                value={days}
                onChange={(e) => {
                  setDays(e.target.value);
                  setSince(
                    e.target.value
                      ? Date.now() - Number(e.target.value) * 86400000
                      : 0,
                  );
                }}
                className="rounded-lg border p-2 text-sm"
              >
                <option value="">All dates</option>
                {timeFilters.map((f) => (
                  <option key={f.value} value={f.value}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {picked && visibleProducts.length > 0 && (
            <div className="mb-3 flex gap-4 text-sm font-medium">
              <button
                onClick={() =>
                  setPicked([
                    ...new Set([...picked, ...visibleProducts.map((p) => p._id)]),
                  ])
                }
                className="underline underline-offset-4"
              >
                Select all loaded ({visibleProducts.length})
              </button>
              {picked.length > 0 && (
                <button
                  onClick={() => setPicked([])}
                  className="underline underline-offset-4"
                >
                  Clear
                </button>
              )}
            </div>
          )}
          {/* Products Grid */}
          {status === "LoadingFirstPage" ? (
            <p>Loading inventory…</p>
          ) : visibleProducts.length === 0 && status === "Exhausted" ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-white py-20 shadow-sm">
              <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-neutral-100">
                <Package size={28} className="text-neutral-500" />
              </div>
              <h3 className="text-lg font-semibold text-neutral-800 mb-2">
                No matching products
              </h3>
              <p className="text-sm text-neutral-500">
                Adjust your filters or add a product above.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-4 xl:grid-cols-5">
              {visibleProducts.map((product) => (
                <ProductCard
                  key={product._id}
                  id={product._id}
                  onOpen={picked ? togglePicked : setSelectedProductId}
                  selected={picked?.includes(product._id)}
                  unpublished={product.listingStatus === "unpublished"}
                  name={product.product_name}
                  image={product.product_images?.cover_image || undefined}
                  price={product.price.base_price}
                  salePrice={getSalePrice(product.price)}
                  stock={product.stock || 0}
                  sold={product.deliveredUnits ?? 0}
                  categoryPath={[
                    product.category?.main_category,
                    product.category?.sub_category,
                    product.category?.sub_sub_category,
                  ]
                    .filter(Boolean)
                    .join(" / ")}
                />
              ))}
            </div>
          )}
          {status === "CanLoadMore" && (
            <button
              onClick={() => loadMore(32)}
              className="mt-4 rounded border px-4 py-2"
            >
              Load more products
            </button>
          )}
          {status === "LoadingMore" && <p>Loading more products…</p>}
          {picked && (
            <BulkDiscountBar
              productIds={picked}
              onCreateSale={() => setCreatingSale(true)}
              onDone={(message) => {
                setPicked(null);
                setNotice(message);
              }}
            />
          )}
        </main>

        {selectedProduct && (
          <ProductDetailsModal
            product={selectedProduct}
            salePrice={getSalePrice(selectedProduct.price)}
            onClose={() => {
              setIsEditingProduct(false);
              setSelectedProductId(null);
            }}
            onEdit={() => setIsEditingProduct(true)}
            onListingAction={async (status) => {
              await updateListing({ productId: selectedProduct._id, status });
              if (status === "deleted") {
                setSelectedProductId(null);
                setNotice("Product deleted.");
              }
            }}
          />
        )}

        {selectedProduct && isEditingProduct && (
          <AddProductModal
            key={selectedProduct._id}
            isOpen
            product={selectedProduct}
            onClose={() => setIsEditingProduct(false)}
          />
        )}

        {creatingSale && picked && (
          <SaleForm
            productIds={picked}
            onClose={() => setCreatingSale(false)}
            onSaved={() => {
              setCreatingSale(false);
              setPicked(null);
              setNotice("Sale created. Manage it on the Sales page.");
            }}
          />
        )}

        {/* Add Product Modal */}
        <AddProductModal
          isOpen={showAddModal}
          onClose={() => setShowAddModal(false)}
          onSuccess={handleProductAdded}
        />
        {notice && (
          <Toast
            message={notice}
            type="success"
            onClose={() => setNotice("")}
          />
        )}
      </div>
    </div>
  );
}

export default function ProductsPage() {
  return (
    <ShopAuthGuard>
      <Inventory />
    </ShopAuthGuard>
  );
}
