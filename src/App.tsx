import { useEffect, useMemo, useRef, useState } from "react";
import { DataTable } from "primereact/datatable";
import { Column } from "primereact/column";
import { InputText } from "primereact/inputtext";
import { Button } from "primereact/button";
import { OverlayPanel } from "primereact/overlaypanel";
import { ProgressSpinner } from "primereact/progressspinner";
import { Paginator } from "primereact/paginator";

// Define the Artwork type
type Artwork = {
  id: number;
  title: string;
  place_of_origin: string | null;
  artist_display: string | null;
  inscriptions: string | null;
  date_start: number | null;
  date_end: number | null;
};

function App() {
  // All states

  const [page, setPage] = useState(1);
  const [data, setData] = useState<Artwork[]>([]);
  const [loading, setLoading] = useState(false);
  const [pagesInfo, setPagesInfo] = useState<Record<number, Artwork[]>>({});
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const opRef = useRef<OverlayPanel | null>(null);
  const [selectNumber, setSelectNumber] = useState<number | string>("");
  const [overlayLoading, setOverlayLoading] = useState(false);
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  // API URL for a given page

  const api = (p: number) => `https://api.artic.edu/api/v1/artworks?page=${p}`;

  //  Fetch data from API and store it.

  const fetchApiInfo = async (p: number) => {
    if (pagesInfo[p]) return pagesInfo[p];
    const res = await fetch(api(p));
    const json = await res.json();

    // Update totals from API response
    if (json.pagination) {
      setTotalRecords(json.pagination.total || 0);
      setTotalPages(json.pagination.total_pages || 0);
    }

    const list: Artwork[] = (json.data || []).map((item: any) => ({
      id: item.id,
      title: item.title,
      place_of_origin: item.place_of_origin ?? "No data found",
      artist_display: item.artist_display ?? "No data found",
      inscriptions: item.inscriptions ?? "No data found",
      date_start: item.date_start ?? "No data found",
      date_end: item.date_end ?? "No data found",
    }));

    setPagesInfo((prev) => ({ ...prev, [p]: list }));
    return list;
  };

  // 2 sec delay during page chage
  const loadPageWithDelay = async (p: number) => {
    setLoading(true);
    await new Promise((res) => setTimeout(res, 2000));
    try {
      const list = await fetchApiInfo(p);
      setData(list);
    } catch (e) {
      console.error(e);
      setData([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPageWithDelay(1);
  }, []);

  // Handle pagination change
  const onPageChange = async (event: any) => {
    const newPage = Math.floor(event.first / event.rows) + 1;
    setPage(newPage);
    await loadPageWithDelay(newPage);
  };

  // Get selected rows for current page
  const selectionForCurrentPage = useMemo(() => {
    return data.filter((d) => selectedIds.has(d.id));
  }, [data, selectedIds]);

  //Update selected IDs when user selects/deselects rows
  const onSelectionChange = (e: any) => {
    const newSelection: Artwork[] = e.value || [];
    setSelectedIds((prev) => {
      const next = new Set(prev);
      data.forEach((item) => {
        if (newSelection.some((s) => s.id === item.id)) next.add(item.id);
        else next.delete(item.id);
      });
      return next;
    });
  };

  // Select N rows starting from the first page triggered from OverlayPanel

  const handleSelectN = async () => {
    const n =
      typeof selectNumber === "string"
        ? parseInt(selectNumber || "0", 10)
        : selectNumber;
    if (!n || n <= 0) return;
    setOverlayLoading(true);
    try {
      const newSelected = new Set<number>();
      let p = 1;
      while (newSelected.size < n && p <= totalPages) {
        let pageData = pagesInfo[p];
        if (!pageData) {
          const res = await fetch(api(p));
          const json = await res.json();
          pageData = (json.data || []).map((item: any) => ({
            id: item.id,
            title: item.title,
            place_of_origin: item.place_of_origin ?? "No data found",
            artist_display: item.artist_display ?? "No data found",
            inscriptions: item.inscriptions ?? "No data found",
            date_start: item.date_start ?? "No data found",
            date_end: item.date_end ?? "No data found",
          }));
          setPagesInfo((prev) => ({ ...prev, [p]: pageData! }));
        }
        for (const it of pageData || []) {
          if (newSelected.size >= n) break;
          newSelected.add(it.id);
        }
        p += 1;
      }
      setSelectedIds(newSelected);
    } finally {
      setOverlayLoading(false);
      opRef.current?.hide?.();
      setSelectNumber("");
    }
  };

  return (
    <>
      <div className="p-m-4">
        <div className="p-card p-p-4 p-shadow-3">
          <h2>Art Institute of Chicago — Artworks</h2>
          <DataTable
            value={data}
            selection={selectionForCurrentPage}
            onSelectionChange={onSelectionChange}
            dataKey="id"
            selectionMode={null}
          >
            <Column
              selectionMode="multiple"
              header={
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    width: "100%",
                  }}
                >
                  <Button
                    type="button"
                    icon="pi pi-angle-down"
                    style={{ color: "black" }}
                    className="p-button-rounded p-button-outlined p-button-sm "
                    onClick={(e) => opRef.current?.toggle(e)}
                  />
                </div>
              }
              headerStyle={{ width: "3rem" }}
            />

            <Column field="title" header="Title" sortable />
            <Column field="place_of_origin" header="Place of origin" />
            <Column field="artist_display" header="Artist" />
            <Column field="inscriptions" header="Inscriptions" />
            <Column field="date_start" header="Start Date " />
            <Column field="date_end" header="End Date" />
          </DataTable>

          <OverlayPanel ref={opRef} showCloseIcon style={{ width: 320 }}>
            <div className="p-fluid">
              <div className="p-field">
                <label htmlFor="selectNumber">Select row number</label>
                <InputText
                  id="selectNumber"
                  value={selectNumber?.toString() || ""}
                  onChange={(e) =>
                    setSelectNumber((e.target as HTMLInputElement).value)
                  }
                  placeholder="Type number (e.g. 20)"
                />
              </div>

              <div
                style={{
                  display: "flex",
                  gap: 8,
                  alignItems: "center",
                  marginTop: 8,
                }}
              >
                <Button
                  label="Select"
                  icon="pi pi-check"
                  className="p-button-rounded"
                  style={{
                    background: "linear-gradient(45deg, #009688, #26a69a)", // Teal gradient
                    color: "white",
                    border: "none",
                  }}
                  onClick={handleSelectN}
                  loading={overlayLoading}
                />
                <Button
                  label="Clear"
                  icon="pi pi-times"
                  className="p-button-rounded"
                  style={{
                    background: "linear-gradient(45deg, #f43f5e, #f87171)", // Rose gradient
                    color: "white",
                    border: "none",
                  }}
                  onClick={() => setSelectedIds(new Set())}
                />
              </div>

              <div style={{ marginTop: 8 }}>
                <small>
                  Enter the number of rows that you want to select / deselect.
                </small>
              </div>
            </div>
          </OverlayPanel>

          {/* Paginator */}
          <div style={{ marginTop: 16 }}>
            <Paginator
              first={(page - 1) * 12}
              rows={12}
              totalRecords={totalRecords}
              onPageChange={onPageChange}
            />
            <div style={{ display: "flex",
                    alignItems: "center",
                    justifyContent: "center", margin: 12 }}>
              Page {page} / {totalPages}
            </div>
          </div>
          
          {/* Spinner */}
           {loading && (
            <div
              style={{
                position: "fixed",
                top: 0,
                left: 0,
                width: "100%",
                height: "100vh",
                inset: 0,
                backgroundColor: "white",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                zIndex: 10,
              }}
            >
              <ProgressSpinner style={{ width: "50px", height: "50px" }} />
            </div>
          )}
        </div>
      </div>
    </>
  );
}

export default App;
