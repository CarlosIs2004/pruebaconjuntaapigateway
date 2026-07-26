import { useState, useEffect, useMemo } from "react"
import { asignacionesApi, usersApi, vehiclesApi, personsApi } from "@/lib/api"
import type { Asignacion, User, Vehicle, Person } from "@/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import { Plus, Trash2, Loader2, User as UserIcon, Car, Search, X, AlertTriangle, Calendar, Users, ListRestart } from "lucide-react"

export default function AssignmentsPage() {
  const [assignments, setAssignments] = useState<Asignacion[]>([])
  const [users, setUsers] = useState<User[]>([])
  const [vehicles, setVehicles] = useState<Vehicle[]>([])
  const [persons, setPersons] = useState<Person[]>([])
  const [loading, setLoading] = useState(true)
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [selectedUser, setSelectedUser] = useState("")
  const [selectedVehicle, setSelectedVehicle] = useState("")
  const [formErrors, setFormErrors] = useState<string>("")

  const [search, setSearch] = useState("")

  const [deleting, setDeleting] = useState<Asignacion | null>(null)
  const [deletingLoading, setDeletingLoading] = useState(false)

  const load = async () => {
    try {
      const [a, u, v, p] = await Promise.all([
        asignacionesApi.list(),
        usersApi.list(),
        vehiclesApi.list(),
        personsApi.list(),
      ])
      setAssignments(a || [])
      setUsers(u || [])
      setVehicles(v || [])
      setPersons(p || [])
    } catch {
      toast.error("Error al cargar datos")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const counts = useMemo(() => ({
    total: assignments.length,
    activas: assignments.filter((a) => a.active !== false).length,
  }), [assignments])

  const userMap = useMemo(() => {
    const map = new Map<string, User>()
    for (const u of users) map.set(u.idPerson, u)
    return map
  }, [users])

  const personMap = useMemo(() => {
    const map = new Map<string, Person>()
    for (const p of persons) map.set(p.id, p)
    return map
  }, [persons])

  const vehicleMap = useMemo(() => {
    const map = new Map<string, Vehicle>()
    for (const v of vehicles) map.set(v.id, v)
    return map
  }, [vehicles])

  const filtradas = useMemo(() => {
    if (!search) return assignments
    const q = search.toLowerCase()
    return assignments.filter((a) => {
      // Person / Username: directo o desde map
      const person = personMap.get(a.userId)
      const u = userMap.get(a.userId)
      const username = (person ? `${person.firstName} ${person.lastName}` : (a.user?.username || u?.username || "")).toLowerCase()
      if (username.includes(q)) return true

      // Vehículo: desde vehicleMap o directo
      const v = vehicleMap.get(a.vehicleId) || (a.vehicle as Vehicle | undefined)
      if (!v) return false

      // Placa, marca, modelo, color
      if ([v.placa, v.marca, v.modelo, v.color].some((f) => f?.toLowerCase().includes(q))) return true

      // Fecha formateada como se muestra en la tabla
      if (a.assignedAt) {
        const fechaStr = new Date(a.assignedAt).toLocaleDateString("es-ES", {
          day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
        })
        if (fechaStr.toLowerCase().includes(q)) return true
      }

      // Estado activo/inactivo
      const statusLabel = a.active !== false ? "activa" : "inactiva"
      if (statusLabel.includes(q)) return true

      return false
    })
  }, [assignments, search, userMap, vehicleMap])

  const handleCreate = async () => {
    setFormErrors("")
    if (!selectedUser) { setFormErrors("Seleccioná un propietario"); return }
    if (!selectedVehicle) { setFormErrors("Seleccioná un vehículo"); return }

    // Validar duplicado exacto (mismo usuario + mismo vehículo)
    const exists = assignments.some(
      (a) => a.userId === selectedUser && a.vehicleId === selectedVehicle
    )
    if (exists) {
      setFormErrors("Ese vehículo ya está asignado a ese propietario")
      return
    }

    setSaving(true)
    try {
      await asignacionesApi.create({ userId: selectedUser, vehicleId: selectedVehicle })
      toast.success("Asignación creada")
      setOpen(false)
      setSelectedUser("")
      setSelectedVehicle("")
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al crear asignación")
    } finally {
      setSaving(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleting) return
    setDeletingLoading(true)
    try {
      await asignacionesApi.delete(deleting.userId, deleting.vehicleId)
      toast.success("Asignación eliminada")
      setDeleting(null)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al eliminar")
    } finally {
      setDeletingLoading(false)
    }
  }

  const resetForm = () => {
    setSelectedUser("")
    setSelectedVehicle("")
    setFormErrors("")
  }

  const activeUsers = useMemo(() => users.filter((u) => u.active), [users])

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Asignaciones</h1>
          <p className="text-sm text-muted-foreground">
            {counts.total} asignación{counts.total !== 1 ? "es" : ""} ·{" "}
            <span className="text-emerald-600 font-medium">{counts.activas}</span> activa{counts.activas !== 1 ? "s" : ""}
            {counts.total - counts.activas > 0 && (
              <> · {counts.total - counts.activas} inactiva{counts.total - counts.activas !== 1 ? "s" : ""}</>
            )}
          </p>
        </div>
        <Dialog open={open} onOpenChange={(v) => { setOpen(v); if (!v) resetForm() }}>
          <DialogTrigger render={<Button><Plus className="mr-2 h-4 w-4" /> Nueva Asignación</Button>} />
<DialogContent className="sm:max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <Users className="h-5 w-5" />
                Asignar vehículo a propietario
              </DialogTitle>
            </DialogHeader>

            <div className="space-y-5">
              <div className="space-y-3 rounded-lg border bg-card p-4">
                <h3 className="text-sm font-medium text-muted-foreground">Datos de la asignación</h3>

                <div className="space-y-1">
                  <Label className="flex items-center gap-1.5">
                    <UserIcon className="h-3.5 w-3.5 text-muted-foreground" /> Propietario *
                  </Label>
                  <Select value={selectedUser} onValueChange={(v) => { if (v) { setSelectedUser(v); setFormErrors("") } }}>
                    <SelectTrigger className="w-full">
                      {(() => {
                        if (!selectedUser) return <SelectValue placeholder="Seleccionar propietario" />
                        const p = personMap.get(selectedUser)
                        if (p) return `${p.firstName} ${p.lastName}`
                        const u = userMap.get(selectedUser)
                        return u ? u.username : selectedUser
                      })()}
                    </SelectTrigger>
                    <SelectContent side="bottom" className="min-w-[var(--anchor-width)] w-auto" align="start">
                      {activeUsers.length === 0 ? (
                        <div className="p-2 text-sm text-muted-foreground text-center">No hay usuarios activos</div>
                      ) : (
                        activeUsers.map((u) => {
                          const p = personMap.get(u.idPerson)
                          return (
                            <SelectItem key={u.idPerson} value={u.idPerson}>
                              {p ? `${p.firstName} ${p.lastName}` : u.username}
                            </SelectItem>
                          )
                        })
                      )}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label className="flex items-center gap-1.5">
                    <Car className="h-3.5 w-3.5 text-muted-foreground" /> Vehículo *
                  </Label>
                  <Select value={selectedVehicle} onValueChange={(v) => { if (v) { setSelectedVehicle(v); setFormErrors("") } }}>
                    <SelectTrigger className="w-full">
                      {(() => {
                        if (!selectedVehicle) return <SelectValue placeholder="Seleccionar vehículo" />
                        const v = vehicleMap.get(selectedVehicle)
                        if (!v) return selectedVehicle
                        return `${v.placa} — ${v.marca} ${v.modelo}`
                      })()}
                    </SelectTrigger>
                    <SelectContent side="bottom" className="min-w-[var(--anchor-width)] w-auto" align="start">
                      {vehicles.length === 0 ? (
                        <div className="p-2 text-sm text-muted-foreground text-center">No hay vehículos disponibles</div>
                      ) : (
                        vehicles.map((v) => (
                          <SelectItem key={v.id} value={v.id}>
                            <span className="flex items-center gap-2 min-w-0 flex-1 whitespace-normal">
                              <span className="font-medium">{v.placa}</span>
                              <span className="text-muted-foreground">—</span>
                              <span className="text-muted-foreground">{v.marca} {v.modelo} · {v.anio}</span>
                            </span>
                          </SelectItem>
                        ))
                      )}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {formErrors && (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-sm flex items-start gap-2">
                  <AlertTriangle className="h-4 w-4 text-destructive mt-0.5 shrink-0" />
                  <span>{formErrors}</span>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" onClick={() => { setOpen(false); resetForm() }}>
                  Cancelar
                </Button>
                <Button onClick={handleCreate} disabled={saving}>
                  {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Asignar
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      <div className="rounded-lg border bg-card p-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por propietario o vehículo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-8 pr-8 h-9"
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
        {search && (
          <div className="flex items-center justify-between border-t mt-2.5 pt-2.5">
            <span className="text-xs text-muted-foreground">
              <strong className="text-foreground font-medium tabular-nums">{filtradas.length}</strong> de {assignments.length} asignación{assignments.length !== 1 ? "es" : ""}
            </span>
            <button
              onClick={() => setSearch("")}
              className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-1 transition-colors"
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
                <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">Propietario</TableHead>
                <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">Vehículo</TableHead>
                <TableHead className="text-xs uppercase tracking-wider text-muted-foreground">Asignado el</TableHead>
                <TableHead className="w-20 text-xs uppercase tracking-wider text-muted-foreground">Acción</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-16">
                    <Loader2 className="mx-auto h-8 w-8 animate-spin text-muted-foreground" />
                    <p className="mt-3 text-sm text-muted-foreground">Cargando asignaciones...</p>
                  </TableCell>
                </TableRow>
              ) : filtradas.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="text-center py-16">
                    <Users className="mx-auto h-10 w-10 text-muted-foreground/40" />
                    {search ? (
                      <>
                        <p className="mt-3 text-sm font-medium">No se encontraron asignaciones</p>
                        <p className="text-xs text-muted-foreground mt-1">Probá con otros términos de búsqueda</p>
                      </>
                    ) : (
                      <>
                        <p className="mt-3 text-sm font-medium">No hay asignaciones</p>
                        <p className="text-xs text-muted-foreground mt-1">Asigná un vehículo a un propietario con el botón "Nueva Asignación"</p>
                      </>
                    )}
                  </TableCell>
                </TableRow>
              ) : (
                filtradas.map((a) => {
                  const fullVehicle = vehicleMap.get(a.vehicleId)
                  const v = fullVehicle || (a.vehicle as Vehicle | undefined)
                  const person = personMap.get(a.userId)
                  const uName = person ? `${person.firstName} ${person.lastName}` : (a.user?.username || userMap.get(a.userId)?.username || a.userId.slice(0, 8))
                  const placa = v?.placa || a.vehicleId.slice(0, 8)
                  const marcaModelo = v ? `${v.marca} ${v.modelo}` : ""
                  return (
                    <TableRow key={`${a.userId}-${a.vehicleId}`} className="group transition-colors hover:bg-muted/30">
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200 shrink-0">
                            <UserIcon className="h-4 w-4" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="text-sm font-medium truncate">{uName}</span>
                            {!a.active && (
                              <Badge variant="secondary" className="text-[10px] px-1 py-0 h-auto w-fit font-normal">Inactiva</Badge>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 shrink-0">
                            <Car className="h-4 w-4" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-mono font-semibold text-sm truncate">{placa}</span>
                            {marcaModelo && (
                              <span className="text-xs text-muted-foreground truncate">{marcaModelo}</span>
                            )}
                            {v?.color && (
                              <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                                <span className="inline-block h-2 w-2 rounded-full border border-border" style={{ backgroundColor: v.color.toLowerCase() }} />
                                {v.color}
                              </span>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {a.assignedAt ? (
                          <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                            <Calendar className="h-3.5 w-3.5 shrink-0" />
                            <span className="whitespace-nowrap">
                              {new Date(a.assignedAt).toLocaleDateString("es-ES", {
                                day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
                              })}
                            </span>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">—</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex gap-0.5 opacity-60 group-hover:opacity-100 transition-all duration-200">
                          <Button
                            variant="ghost" size="icon"
                            onClick={() => setDeleting(a)}
                            title="Eliminar asignación"
                            className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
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
              Eliminar asignación
            </DialogTitle>
          </DialogHeader>

          {deleting && (() => {
              const delVeh = vehicleMap.get(deleting.vehicleId) || (deleting.vehicle as Vehicle | undefined)
              const person = personMap.get(deleting.userId)
              const delUser = person ? `${person.firstName} ${person.lastName}` : (deleting.user?.username || userMap.get(deleting.userId)?.username || deleting.userId.slice(0, 8))
              return (
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200">
                    <UserIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-medium">{delUser}</p>
                    <p className="text-sm text-muted-foreground">Propietario</p>
                  </div>
                </div>
                <Separator />
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200">
                    <Car className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-mono font-semibold">{delVeh?.placa || deleting.vehicleId.slice(0, 8)}</p>
                    <p className="text-sm text-muted-foreground">
                      {delVeh ? `${delVeh.marca} ${delVeh.modelo}` : ""}
                    </p>
                    {delVeh?.color && (
                      <span className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
                        <span className="inline-block h-2.5 w-2.5 rounded-full border border-border" style={{ backgroundColor: delVeh.color.toLowerCase() }} />
                        {delVeh.color}
                      </span>
                    )}
                  </div>
                </div>
                {deleting.assignedAt && (
                  <>
                    <Separator />
                    <div className="flex items-center gap-2 text-sm text-muted-foreground">
                      <Calendar className="h-4 w-4" />
                      Asignado el {new Date(deleting.assignedAt).toLocaleDateString("es-ES", {
                        day: "2-digit", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit"
                      })}
                    </div>
                  </>
                )}
              </div>

              <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-sm">
                <p className="font-medium flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4" />
                  Esta acción no se puede deshacer
                </p>
                <p className="text-muted-foreground text-xs mt-1">
                  La asignación será eliminada permanentemente.
                </p>
              </div>

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setDeleting(null)} disabled={deletingLoading}>
                  Cancelar
                </Button>
                <Button variant="destructive" onClick={confirmDelete} disabled={deletingLoading}>
                  {deletingLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Eliminar asignación
                </Button>
              </div>
            </div>
          )})()}
        </DialogContent>
      </Dialog>
    </div>
  )
}
