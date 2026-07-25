import { useState, useEffect, useMemo } from "react"
import { spacesApi, zonesApi } from "@/lib/api"
import type { Espacio, Zona, EspacioPayload, TipoEspacio, EstadoEspacio } from "@/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import { Plus, Trash2, Loader2, Car, Bike, Bus, Search, X, MapPin, AlertTriangle, ListRestart } from "lucide-react"

type FormErrors = Partial<Record<keyof EspacioPayload, string>>

const INITIAL_FORM: EspacioPayload = { codigo: "", idZona: "", descripcion: "", tipo: "AUTO", estado: "DISPONIBLE" }

function validate(form: EspacioPayload): FormErrors {
  const errors: FormErrors = {}
  if (!form.idZona) errors.idZona = "Seleccioná una zona"
  if (!form.codigo?.trim()) errors.codigo = "El código es obligatorio"
  return errors
}

const tipoConfig: Record<TipoEspacio, { label: string; icon: typeof Car; color: string }> = {
  AUTO: { label: "Auto", icon: Car, color: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200" },
  MOTO: { label: "Moto", icon: Bike, color: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900 dark:text-emerald-200" },
  BUSETA: { label: "Buseta", icon: Bus, color: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200" },
}

const estadoConfig: Record<EstadoEspacio, { label: string; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  DISPONIBLE: { label: "Disponible", variant: "default" },
  OCUPADO: { label: "Ocupado", variant: "destructive" },
  INACTIVO: { label: "Inactivo", variant: "secondary" },
}

export default function SpacesPage() {
  const [espacios, setEspacios] = useState<Espacio[]>([])
  const [zonas, setZonas] = useState<Zona[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<EspacioPayload>(INITIAL_FORM)
  const [errors, setErrors] = useState<FormErrors>({})

  const [search, setSearch] = useState("")
  const [filtroTipo, setFiltroTipo] = useState<TipoEspacio | "TODOS">("TODOS")
  const [filtroEstado, setFiltroEstado] = useState<EstadoEspacio | "TODOS">("TODOS")
  const [filtroZona, setFiltroZona] = useState<string>("TODAS")

  const [deleting, setDeleting] = useState<Espacio | null>(null)
  const [deletingLoading, setDeletingLoading] = useState(false)

  const load = async () => {
    try {
      const [e, z] = await Promise.all([spacesApi.list(), zonesApi.list()])
      setEspacios(e || [])
      setZonas(z || [])
    } catch {
      toast.error("Error al cargar datos")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const counts = useMemo(() => {
    const total = espacios.length
    const disponibles = espacios.filter((e) => e.estado === "DISPONIBLE").length
    const ocupados = espacios.filter((e) => e.estado === "OCUPADO").length
    const inactivos = espacios.filter((e) => e.estado === "INACTIVO").length
    return { total, disponibles, ocupados, inactivos }
  }, [espacios])

  const filtrados = useMemo(() => {
    return espacios.filter((e) => {
      if (filtroTipo !== "TODOS" && e.tipo !== filtroTipo) return false
      if (filtroEstado !== "TODOS" && e.estado !== filtroEstado) return false
      if (filtroZona !== "TODAS" && e.idZona !== filtroZona) return false
      if (search) {
        const q = search.toLowerCase()
        if (
          !e.codigo.toLowerCase().includes(q) &&
          !(e.nombreZona || "").toLowerCase().includes(q)
        ) return false
      }
      return true
    })
  }, [espacios, search, filtroTipo, filtroEstado, filtroZona])

  const resetForm = () => {
    setForm(INITIAL_FORM)
    setErrors({})
  }

  const set = (field: keyof EspacioPayload, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors((prev) => { const { [field]: _, ...rest } = prev; return rest })
  }

  const handleSubmit = async () => {
    const errs = validate(form)
    if (Object.keys(errs).length > 0) { setErrors(errs); return }

    setSaving(true)
    try {
      await spacesApi.create(form)
      toast.success("Espacio creado")
      setOpen(false)
      resetForm()
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al guardar")
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleting) return
    setDeletingLoading(true)
    try {
      await spacesApi.delete(deleting.id)
      toast.success("Espacio eliminado")
      setDeleting(null)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al eliminar")
    } finally {
      setDeletingLoading(false)
    }
  }

  const handleEstadoChange = async (esp: Espacio, nuevoEstado: EstadoEspacio) => {
    try {
      await spacesApi.cambiarEstado(esp.id, nuevoEstado)
      toast.success(`Estado cambiado a ${estadoConfig[nuevoEstado].label.toLowerCase()}`)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al cambiar estado")
    }
  }

  const err = (field: keyof EspacioPayload) =>
    errors[field] ? <p className="text-xs text-destructive mt-1">{errors[field]}</p> : null

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Espacios</h1>
          <p className="text-sm text-muted-foreground">
            {counts.total} espacio{counts.total !== 1 ? "s" : ""} ·{" "}
            <span className="text-emerald-600 font-medium">{counts.disponibles}</span> disponible{counts.disponibles !== 1 ? "s" : ""} ·{" "}
            <span className="text-red-600 font-medium">{counts.ocupados}</span> ocupado{counts.ocupados !== 1 ? "s" : ""} ·{" "}
            {counts.inactivos} inactivo{counts.inactivos !== 1 ? "s" : ""}
          </p>
        </div>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm() }}>
          <DialogTrigger render={<Button><Plus className="mr-2 h-4 w-4" /> Nuevo Espacio</Button>} />
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                Nuevo Espacio
              </DialogTitle>
            </DialogHeader>

            <form onSubmit={(e) => { e.preventDefault(); handleSubmit() }} className="space-y-5">
              <div className="space-y-3 rounded-lg border bg-card p-4">
                <h3 className="text-sm font-medium text-muted-foreground">Información del espacio</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="codigo">Código *</Label>
                    <Input
                      id="codigo"
                      placeholder="Ej: ESP-001"
                      value={form.codigo || ""}
                      onChange={(e) => set("codigo", e.target.value)}
                      className={errors.codigo ? "border-destructive" : ""}
                    />
                    {err("codigo")}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="tipo">Tipo *</Label>
                    <Select value={form.tipo} onValueChange={(v) => v && set("tipo", v)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="AUTO">Auto</SelectItem>
                        <SelectItem value="MOTO">Moto</SelectItem>
                        <SelectItem value="BUSETA">Buseta</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="idZona">Zona *</Label>
                  <Select value={form.idZona} onValueChange={(v) => v && set("idZona", v)}>
                    <SelectTrigger className="truncate">
                      {(() => {
                        if (!form.idZona) return <SelectValue placeholder="Seleccionar zona" />
                        const z = zonas.find((z) => z.idZona === form.idZona)
                        return z ? z.nombre : form.idZona
                      })()}
                    </SelectTrigger>
                    <SelectContent>
                      {zonas.map((z) => (
                        <SelectItem key={z.idZona} value={z.idZona}>
                          {z.codigo} — {z.nombre}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {err("idZona")}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="descripcion">Descripción</Label>
                  <Input
                    id="descripcion"
                    placeholder="Opcional"
                    value={form.descripcion || ""}
                    onChange={(e) => set("descripcion", e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="estado">Estado inicial</Label>
                  <Select value={form.estado || "DISPONIBLE"} onValueChange={(v) => v && set("estado", v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="DISPONIBLE">Disponible</SelectItem>
                      <SelectItem value="INACTIVO">Inactivo</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => { setOpen(false); resetForm() }}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Crear
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-lg border bg-card p-3 space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-3">
          <div className="relative sm:max-w-64 flex-1">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Buscar por código o zona..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-8 h-9 text-sm"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:flex sm:flex-nowrap gap-2">
            <Select value={filtroTipo} onValueChange={(v) => v && setFiltroTipo(v as TipoEspacio | "TODOS")}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Tipo" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="TODOS">Todos</SelectItem>
                <SelectItem value="AUTO">Auto</SelectItem>
                <SelectItem value="MOTO">Moto</SelectItem>
                <SelectItem value="BUSETA">Buseta</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filtroEstado} onValueChange={(v) => v && setFiltroEstado(v as EstadoEspacio | "TODOS")}>
              <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Estado" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="TODOS">Todos</SelectItem>
                <SelectItem value="DISPONIBLE">Disponible</SelectItem>
                <SelectItem value="OCUPADO">Ocupado</SelectItem>
                <SelectItem value="INACTIVO">Inactivo</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filtroZona} onValueChange={(v) => v && setFiltroZona(v)}>
              <SelectTrigger className="sm:min-w-36 h-9 text-sm truncate">
                {(() => {
                  if (filtroZona === "TODAS") return <SelectValue placeholder="Zona" />
                  const z = zonas.find((z) => z.idZona === filtroZona)
                  return z ? z.nombre : filtroZona
                })()}
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="TODAS">Todas las zonas</SelectItem>
                {zonas.map((z) => (
                  <SelectItem key={z.idZona} value={z.idZona}>
                    {z.codigo} — {z.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {(search || filtroTipo !== "TODOS" || filtroEstado !== "TODOS" || filtroZona !== "TODAS") && (
          <div className="flex items-center justify-between text-xs text-muted-foreground border-t pt-2.5">
            <div className="flex items-center gap-4">
              <span>
                <strong className="text-foreground font-medium tabular-nums">{filtrados.length}</strong> de {espacios.length} espacio{espacios.length !== 1 ? "s" : ""}
              </span>
              {filtroTipo !== "TODOS" && (
                <span className="inline-flex items-center gap-1">
                  Tipo: <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-auto font-normal">{tipoConfig[filtroTipo as TipoEspacio]?.label || filtroTipo}</Badge>
                </span>
              )}
              {filtroEstado !== "TODOS" && (
                <span className="inline-flex items-center gap-1">
                  Estado: <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-auto font-normal">{estadoConfig[filtroEstado as EstadoEspacio]?.label || filtroEstado}</Badge>
                </span>
              )}
              {filtroZona !== "TODAS" && (
                <span className="inline-flex items-center gap-1">
                  Zona: <Badge variant="outline" className="text-[10px] px-1.5 py-0 h-auto font-normal max-w-24 truncate">{zonas.find((z) => z.idZona === filtroZona)?.nombre || filtroZona}</Badge>
                </span>
              )}
            </div>
            <button
              onClick={() => { setSearch(""); setFiltroTipo("TODOS"); setFiltroEstado("TODOS"); setFiltroZona("TODAS") }}
              className="inline-flex items-center gap-1 hover:text-foreground transition-colors"
            >
              <ListRestart className="h-3 w-3" />
              Limpiar
            </button>
          </div>
        )}
      </div>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead className="w-8"></TableHead>
                <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">Código</TableHead>
                <TableHead className="text-xs uppercase tracking-wider text-muted-foreground hidden sm:table-cell">Tipo</TableHead>
                <TableHead className="text-xs uppercase tracking-wider text-muted-foreground hidden md:table-cell">Zona</TableHead>
                <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">Estado</TableHead>
                <TableHead className="w-44 text-xs uppercase tracking-wider text-muted-foreground">Acciones</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-16">
                    <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                    <p className="mt-3 text-sm text-muted-foreground">Cargando espacios...</p>
                  </TableCell>
                </TableRow>
              ) : filtrados.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-16">
                    <MapPin className="mx-auto h-10 w-10 text-muted-foreground/40" />
                    {search || filtroTipo !== "TODOS" || filtroEstado !== "TODOS" || filtroZona !== "TODAS" ? (
                      <>
                        <p className="mt-3 text-sm font-medium">No se encontraron espacios</p>
                        <p className="text-xs text-muted-foreground mt-1">Probá con otros filtros</p>
                      </>
                    ) : (
                      <>
                        <p className="mt-3 text-sm font-medium">No hay espacios registrados</p>
                        <p className="text-xs text-muted-foreground mt-1">Agregá el primer espacio con el botón "Nuevo Espacio"</p>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                filtrados.map((esp) => {
                  const tc = tipoConfig[esp.tipo]
                  const ec = estadoConfig[esp.estado]
                  const Icon = tc.icon
                  return (
                    <TableRow
                      key={esp.id}
                      className="group transition-colors hover:bg-muted/30 data-[state=selected]:bg-muted"
                    >
                      <TableCell className="pr-0">
                        <div className={`flex h-8 w-8 items-center justify-center rounded-md ${tc.color} group-hover:shadow-sm transition-shadow`}>
                          <Icon className="h-4 w-4" />
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="font-mono font-semibold text-sm">{esp.codigo}</span>
                        <span className="block text-[10px] text-muted-foreground sm:hidden">{tc.label}</span>
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <span className="text-sm font-medium">{tc.label}</span>
                      </TableCell>
                      <TableCell className="hidden md:table-cell">
                        <Badge variant="outline" className="bg-muted/50 text-xs font-normal">
                          {esp.nombreZona || "—"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span className={`inline-block h-2 w-2 rounded-full ${
                            esp.estado === "DISPONIBLE" ? "bg-emerald-500" :
                            esp.estado === "OCUPADO" ? "bg-red-500" : "bg-muted-foreground/40"
                          }`} />
                          <Badge variant={ec.variant} className="font-normal">{ec.label}</Badge>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1 opacity-60 group-hover:opacity-100 transition-all duration-200">
                          <Select
                            value={esp.estado}
                            disabled={esp.estado === "OCUPADO"}
                            onValueChange={(v) => v !== esp.estado && handleEstadoChange(esp, v as EstadoEspacio)}
                          >
                            <SelectTrigger className="h-8 w-[120px] text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="DISPONIBLE">Disponible</SelectItem>
                              <SelectItem value="INACTIVO">Inactivo</SelectItem>
                              {esp.estado === "OCUPADO" && (
                                <SelectItem value="OCUPADO">Ocupado</SelectItem>
                              )}
                            </SelectContent>
                          </Select>
                          <Button
                            variant="ghost" size="icon"
                            onClick={() => setDeleting(esp)}
                            disabled={esp.estado === "OCUPADO"}
                            title={esp.estado === "OCUPADO" ? "No se puede eliminar un espacio ocupado" : "Eliminar"}
                            className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </div>
      </Card>

      <Dialog open={!!deleting} onOpenChange={(v) => { if (!v) setDeleting(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Eliminar espacio
            </DialogTitle>
          </DialogHeader>

          {deleting && (
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
                <div className="flex items-center gap-3">
                  {(() => {
                    const tc = tipoConfig[deleting.tipo] || tipoConfig.AUTO
                    const Icon = tc.icon
                    return (
                      <div className={`flex h-10 w-10 items-center justify-center rounded-lg ${tc.color}`}>
                        <Icon className="h-5 w-5" />
                      </div>
                    )
                  })()}
                  <div>
                    <p className="font-mono font-semibold text-lg">{deleting.codigo}</p>
                    <p className="text-sm text-muted-foreground">
                      {tipoConfig[deleting.tipo].label} · {deleting.nombreZona || "Sin zona"}
                    </p>
                  </div>
                </div>
                <Separator />
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div><span className="text-muted-foreground">Estado:</span> {estadoConfig[deleting.estado].label}</div>
                  <div><span className="text-muted-foreground">Tipo:</span> {tipoConfig[deleting.tipo].label}</div>
                </div>
              </div>

              <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-sm">
                <p className="font-medium flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Esta acción no se puede deshacer
                </p>
                <p className="text-muted-foreground text-xs mt-1">
                  El espacio y todos sus datos asociados serán eliminados permanentemente.
                </p>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setDeleting(null)} disabled={deletingLoading}>
                  Cancelar
                </Button>
                <Button variant="destructive" onClick={confirmDelete} disabled={deletingLoading}>
                  {deletingLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Eliminar espacio
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
