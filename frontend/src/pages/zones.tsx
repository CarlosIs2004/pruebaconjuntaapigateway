import { useState, useEffect, useCallback, useMemo } from "react"
import { zonesApi } from "@/lib/api"
import type { Zona, ZonaPayload, TipoZona } from "@/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { Label } from "@/components/ui/label"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { toast } from "sonner"
import { Plus, Pencil, Loader2, MapPin, Hash, Layers, FileText, ToggleLeft, Search, X } from "lucide-react"

type FormErrors = Partial<Record<keyof ZonaPayload, string>>

const INITIAL_FORM: ZonaPayload = { nombre: "", descripcion: "", tipo: "REGULAR", capacidad: 10 }

function validate(form: ZonaPayload): FormErrors {
  const errors: FormErrors = {}
  if (!form.nombre.trim()) errors.nombre = "El nombre es obligatorio"
  else if (form.nombre.length > 32) errors.nombre = "Máximo 32 caracteres"
  if (form.capacidad < 1) errors.capacidad = "Mínimo 1"
  else if (form.capacidad > 100) errors.capacidad = "Máximo 100"
  return errors
}

const tipoConfig: Record<TipoZona, { label: string; color: string; icon: typeof MapPin }> = {
  VIP: { label: "VIP", color: "bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-200", icon: MapPin },
  REGULAR: { label: "Regular", color: "bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200", icon: Layers },
}

export default function ZonesPage() {
  const [zones, setZones] = useState<Zona[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState<Zona | null>(null)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState<ZonaPayload>(INITIAL_FORM)
  const [errors, setErrors] = useState<FormErrors>({})

  const load = useCallback(async () => {
    try {
      const data = await zonesApi.list()
      setZones(data || [])
    } catch {
      toast.error("Error al cargar zonas")
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  const [search, setSearch] = useState("")
  const [filtroTipo, setFiltroTipo] = useState<TipoZona | "TODAS">("TODAS")
  const [filtroEstado, setFiltroEstado] = useState<"TODAS" | "ACTIVAS" | "INACTIVAS">("TODAS")

  const counts = useMemo(() => {
    const total = zones.length
    const activas = zones.filter((z) => z.estado === 1).length
    return { total, activas, inactivas: total - activas }
  }, [zones])

  const filtradas = useMemo(() => {
    return zones.filter((z) => {
      if (filtroTipo !== "TODAS" && z.tipo !== filtroTipo) return false
      if (filtroEstado === "ACTIVAS" && z.estado !== 1) return false
      if (filtroEstado === "INACTIVAS" && z.estado === 1) return false
      if (search) {
        const q = search.toLowerCase()
        if (!z.nombre.toLowerCase().includes(q) && !z.codigo.toLowerCase().includes(q)) return false
      }
      return true
    })
  }, [zones, search, filtroTipo, filtroEstado])

  const resetForm = () => {
    setForm(INITIAL_FORM)
    setErrors({})
    setEditing(null)
  }

  const set = (field: keyof ZonaPayload, value: string | number) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    if (errors[field]) setErrors((prev) => { const { [field]: _, ...rest } = prev; return rest })
  }

  const openEdit = (z: Zona) => {
    setForm({ nombre: z.nombre, descripcion: z.descripcion || "", tipo: z.tipo, capacidad: z.capacidad })
    setEditing(z)
    setErrors({})
    setOpen(true)
  }

  const openCreate = () => {
    resetForm()
    setOpen(true)
  }

  const handleSubmit = async () => {
    const errs = validate(form)
    if (Object.keys(errs).length > 0) { setErrors(errs); return }

    setSaving(true)
    try {
      if (editing) {
        await zonesApi.update(editing.idZona, form)
        toast.success("Zona actualizada")
      } else {
        await zonesApi.create(form)
        toast.success("Zona creada")
      }
      setOpen(false)
      resetForm()
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al guardar")
    } finally {
      setSaving(false)
    }
  }

  const handleToggle = async (z: Zona) => {
    try {
      await zonesApi.toggleEstado(z.idZona)
      toast.success(z.estado === 1 ? "Zona desactivada" : "Zona activada")
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al cambiar estado")
    }
  }

  const err = (field: keyof ZonaPayload) =>
    errors[field] ? <p className="text-xs text-destructive mt-1">{errors[field]}</p> : null

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Zonas</h1>
          <p className="text-sm text-muted-foreground">
            {counts.total} zona{counts.total !== 1 ? "s" : ""} · {counts.activas} activa{counts.activas !== 1 ? "s" : ""} · {counts.inactivas} inactiva{counts.inactivas !== 1 ? "s" : ""}
          </p>
        </div>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm() }}>
          <DialogTrigger render={<Button onClick={openCreate}><Plus className="mr-2 h-4 w-4" /> Nueva Zona</Button>} />
          <DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <MapPin className="h-5 w-5" />
                {editing ? "Editar Zona" : "Nueva Zona"}
              </DialogTitle>
            </DialogHeader>

            <form onSubmit={(e) => { e.preventDefault(); handleSubmit() }} className="space-y-5">
              <div className="space-y-3 rounded-lg border bg-card p-4">
                <h3 className="text-sm font-medium text-muted-foreground">Información general</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="nombre" className="flex items-center gap-1.5">
                      <FileText className="h-3.5 w-3.5 text-muted-foreground" /> Nombre *
                    </Label>
                    <Input
                      id="nombre"
                      value={form.nombre}
                      onChange={(e) => set("nombre", e.target.value)}
                      maxLength={32}
                      className={errors.nombre ? "border-destructive" : ""}
                    />
                    <div className="flex justify-between">
                      {err("nombre")}
                      <span className="ml-auto text-[10px] text-muted-foreground">{form.nombre.length}/32</span>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="tipo" className="flex items-center gap-1.5">
                      <Layers className="h-3.5 w-3.5 text-muted-foreground" /> Tipo
                    </Label>
                    <Select value={form.tipo} onValueChange={(v) => set("tipo", v as TipoZona)}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="VIP">VIP</SelectItem>
                        <SelectItem value="REGULAR">Regular</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="capacidad" className="flex items-center gap-1.5">
                    <Hash className="h-3.5 w-3.5 text-muted-foreground" /> Capacidad (1–100)
                  </Label>
                  <Input
                    id="capacidad"
                    type="number"
                    min={1}
                    max={100}
                    value={form.capacidad}
                    onChange={(e) => set("capacidad", parseInt(e.target.value) || 0)}
                    className={errors.capacidad ? "border-destructive" : ""}
                  />
                  {err("capacidad")}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="descripcion">Descripción</Label>
                  <Textarea
                    id="descripcion"
                    value={form.descripcion || ""}
                    onChange={(e) => set("descripcion", e.target.value)}
                    className="resize-none"
                    rows={3}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => { setOpen(false); resetForm() }}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={saving}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {editing ? "Actualizar" : "Crear"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por nombre o código..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 pr-8"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <Select value={filtroTipo} onValueChange={(v) => setFiltroTipo(v as TipoZona | "TODAS")}>
          <SelectTrigger className="w-32"><SelectValue placeholder="Tipo" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="TODAS">Todas</SelectItem>
            <SelectItem value="VIP">VIP</SelectItem>
            <SelectItem value="REGULAR">Regular</SelectItem>
          </SelectContent>
        </Select>
        <Select value={filtroEstado} onValueChange={(v) => setFiltroEstado(v as "TODAS" | "ACTIVAS" | "INACTIVAS")}>
          <SelectTrigger className="w-36"><SelectValue placeholder="Estado" /></SelectTrigger>
          <SelectContent>
            <SelectItem value="TODAS">Todas</SelectItem>
            <SelectItem value="ACTIVAS">Activas</SelectItem>
            <SelectItem value="INACTIVAS">Inactivas</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8"></TableHead>
                <TableHead>Código</TableHead>
                <TableHead>Nombre</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Capacidad</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead className="w-28">Acción</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-16">
                    <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                    <p className="mt-3 text-sm text-muted-foreground">Cargando zonas...</p>
                  </TableCell>
                </TableRow>
              ) : filtradas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="text-center py-16">
                    <MapPin className="mx-auto h-10 w-10 text-muted-foreground/40" />
                    {search || filtroTipo !== "TODAS" || filtroEstado !== "TODAS" ? (
                      <>
                        <p className="mt-3 text-sm font-medium">No se encontraron zonas</p>
                        <p className="text-xs text-muted-foreground mt-1">Probá con otros filtros</p>
                        <Button variant="link" size="sm" className="mt-1" onClick={() => { setSearch(""); setFiltroTipo("TODAS"); setFiltroEstado("TODAS") }}>
                          Limpiar filtros
                        </Button>
                      </>
                    ) : (
                      <>
                        <p className="mt-3 text-sm font-medium">No hay zonas registradas</p>
                        <p className="text-xs text-muted-foreground mt-1">Agregá la primera zona con el botón "Nueva Zona"</p>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                filtradas.map((z) => {
                  const inactivo = z.estado !== 1
                  const tc = tipoConfig[z.tipo]
                  const Icon = tc.icon
                  const ocupacion = z.ocupacion ?? 0
                  return (
                    <TableRow key={z.idZona} className={inactivo ? "opacity-60" : "group"}>
                      <TableCell className="pr-0">
                        <div className={`flex h-8 w-8 items-center justify-center rounded-md ${tc.color}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                      </TableCell>
                      <TableCell><span className="font-mono font-semibold text-sm">{z.codigo}</span></TableCell>
                      <TableCell>
                        <div className="flex flex-col">
                          <span className="font-medium text-sm leading-tight">{z.nombre}</span>
                          {z.descripcion && (
                            <span className="text-xs text-muted-foreground leading-tight line-clamp-1">{z.descripcion}</span>
                          )}
                        </div>
                      </TableCell>
                      <TableCell><Badge variant="outline" className={tc.color}>{tc.label}</Badge></TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <span className="text-sm tabular-nums">{z.capacidad}</span>
                          <div className="flex items-center gap-1.5">
                            <div className="h-1.5 w-16 rounded-full bg-muted overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  ocupacion > 80 ? "bg-destructive" : ocupacion > 50 ? "bg-amber-500" : "bg-emerald-500"
                                }`}
                                style={{ width: `${ocupacion}%` }}
                              />
                            </div>
                            <span className="text-[10px] text-muted-foreground tabular-nums">{ocupacion}%</span>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <Badge variant={inactivo ? "secondary" : "default"}>
                          {inactivo ? "Inactivo" : "Activo"}
                        </Badge>
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-0.5 opacity-60 group-hover:opacity-100 transition-opacity">
                          <Button
                            variant="ghost" size="icon"
                            onClick={() => openEdit(z)}
                            disabled={inactivo}
                            title="Editar"
                            className="h-8 w-8"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            variant="ghost" size="icon"
                            onClick={() => handleToggle(z)}
                            title={inactivo ? "Activar" : "Desactivar"}
                            className="h-8 w-8"
                          >
                            <ToggleLeft className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  )
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  )
}
