import { Suspense } from "react";
import { ListingsTable } from "@/components/ListingsTable";
import { PageTitle } from "@/components/ui";

export default function ListingsPage() {
  return (
    <>
      <PageTitle title="Listings" sub="Sample listings across Austin, Dallas, Houston and San Antonio, each linked to its owner of record and the people behind it." />
      <Suspense>
        <ListingsTable />
      </Suspense>
    </>
  );
}
