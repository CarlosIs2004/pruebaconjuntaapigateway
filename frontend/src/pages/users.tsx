import { useState, useEffect, useMemo } from "react"
import { usersApi, asignacionesApi } from "@/lib/api"
import type { User, Asignacion } from "@/types"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Card, CardContent } from "@/components/ui/card"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Badge } from "@/components/ui/badge"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { toast } from "sonner"
import { Plus, Trash2, Loader2, AlertTriangle, Car, UserIcon, Search, X } from "lucide-react"
import { useForm } from "@conform-to/react"
import { parseWithZod } from "@conform-to/zod"
import { z } from "zod"

const schema = z.object({
  idPerson: z.string().uuid("UUID inválido"),
  username: z.string().min(4, "Mínimo 4 caracteres").max(15, "Máximo 15").regex(/^[a-zA-Z0-9_]+$/, "Solo letras, números y _"),
  password: z.string().min(11, "Mínimo 11 caracteres").max(255),
})

export default function UsersPage() {
  const [users, setUsers] = useState<User[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [open, setOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [assignments, setAssignments] = useState<Asignacion[]>([])
  const [deleting, setDeleting] = useState<User | null>(null)
  const [deletingLoading, setDeletingLoading] = useState(false)

  const [form, fields] = useForm({
    onValidate({ formData }) {
      return parseWithZod(formData, { schema })
    },
  })

  const load = async () => {
    try {
      const [data, asigs] = await Promise.all([
        usersApi.list(),
        asignacionesApi.list().catch(() => []),
      ])
      setUsers(data || [])
      setAssignments(asigs || [])
    } catch {
      toast.error("Error al cargar usuarios")
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [])

  const assignedUserIds = useMemo(() => {
    const ids = new Set<string>()
    for (const a of assignments) {
      if (a.active !== false) ids.add(a.userId)
    }
    return ids
  }, [assignments])

  const userAssignments = useMemo(() => {
    const map = new Map<string, { placa: string; fecha: string }[]>()
    for (const a of assignments) {
      if (a.active !== false) {
        const list = map.get(a.userId) || []
        list.push({
          placa: a.vehicle?.placa || a.vehicleId.slice(0, 8),
          fecha: a.fechaAsignacion || a.assignedAt || "",
        })
        map.set(a.userId, list)
      }
    }
    return map
  }, [assignments])

  const filtered = useMemo(() => {
    if (!search.trim()) return users
    const q = search.toLowerCase()
    return users.filter((u) => {
      const statusLabel = u.active ? "activo" : "inactivo"
      return (
        u.username.toLowerCase().includes(q) ||
        u.idPerson.toLowerCase().includes(q) ||
        statusLabel.includes(q) ||
        (u.lastLogin && new Date(u.lastLogin).toLocaleDateString("es-ES").includes(q)) ||
        new Date(u.createdAt).toLocaleDateString("es-ES").includes(q)
      )
    })
  }, [users, search])

  const confirmDelete = async () => {
    if (!deleting) return
    setDeletingLoading(true)
    try {
      await usersApi.hardDelete(deleting.idPerson)
      toast.success("Usuario eliminado")
      setDeleting(null)
      load()
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Error al eliminar")
    } finally {
      setDeletingLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const formData = new FormData(e.currentTarget)
    const data = Object.fromEntries(formData)
    setSaving(true)
    try {
      await usersApi.create(data as Partial<User>)
      toast.success("Usuario creado")
      setOpen(false)
      load()
    } catch {
      toast.error("Error al guardar")
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Usuarios</h1>
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogTrigger render={<Button><Plus className="mr-2 h-4 w-4" /> Nuevo</Button>} />
          <DialogContent>
            <DialogHeader><DialogTitle>Nuevo Usuario</DialogTitle></DialogHeader>
            <form id={form.id} onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="idPerson">ID Persona (UUID)</Label>
                <Input id="idPerson" name="idPerson" placeholder="550e8400-e29b-41d4-a716-446655440000" required />
                {fields.idPerson?.errors && <p className="text-sm text-destructive">{fields.idPerson.errors}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="username">Usuario (4-15 caracteres)</Label>
                <Input id="username" name="username" required />
                {fields.username?.errors && <p className="text-sm text-destructive">{fields.username.errors}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Contraseña (mín. 11 caracteres)</Label>
                <Input id="password" name="password" type="password" required />
                {fields.password?.errors && <p className="text-sm text-destructive">{fields.password.errors}</p>}
              </div>
              <Button type="submit" disabled={saving}>
                {saving && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Crear
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          placeholder="Buscar por usuario, ID, estado..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="pl-8 pr-8 h-9"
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

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuario</TableHead>
                <TableHead>ID Persona</TableHead>
                <TableHead>Estado</TableHead>
                <TableHead>Último Login</TableHead>
                <TableHead>Creado</TableHead>
                <TableHead className="w-20">Acción</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={6} className="text-center py-8">Cargando...</TableCell></TableRow>
              ) : filtered.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12">
                    {search ? (
                      <div className="flex flex-col items-center gap-1">
                        <Search className="h-8 w-8 text-muted-foreground/50" />
                        <p className="text-sm text-muted-foreground">No se encontraron usuarios</p>
                        <Button variant="link" size="sm" onClick={() => setSearch("")}>
                          Limpiar filtros
                        </Button>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">Sin usuarios</span>
                    )}
                  </TableCell>
                </TableRow>
              ) : filtered.map((u) => (
                <TableRow key={u.idPerson} className="group">
                  <TableCell className="font-medium">{u.username}</TableCell>
                  <TableCell className="font-mono text-xs">{u.idPerson}</TableCell>
                  <TableCell><Badge variant={u.active ? "default" : "secondary"}>{u.active ? "Activo" : "Inactivo"}</Badge></TableCell>
                  <TableCell className="text-xs text-muted-foreground">{u.lastLogin ? new Date(u.lastLogin).toLocaleString() : "—"}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">{new Date(u.createdAt).toLocaleDateString()}</TableCell>
                  <TableCell>
                    <div className="flex gap-0.5 opacity-60 group-hover:opacity-100 transition-opacity">
                      <Button
                        variant="ghost" size="icon"
                        onClick={() => setDeleting(u)}
                        title="Eliminar"
                        className="h-8 w-8 text-destructive hover:text-destructive hover:bg-destructive/10"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* Delete dialog */}
      <Dialog open={!!deleting} onOpenChange={(v) => { if (!v) setDeleting(null) }}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-destructive">
              <AlertTriangle className="h-5 w-5" />
              Eliminar usuario
            </DialogTitle>
          </DialogHeader>

          {deleting && (() => {
            const isAssigned = assignedUserIds.has(deleting.idPerson)
            const asigs = userAssignments.get(deleting.idPerson) || []
            return (
            <div className="space-y-4">
              <div className="rounded-lg border bg-muted/30 p-4 space-y-2">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200">
                    <UserIcon className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="font-semibold">{deleting.username}</p>
                    <p className="text-xs text-muted-foreground font-mono">{deleting.idPerson}</p>
                  </div>
                </div>
                <Separator />
                <div className="text-sm">
                  <span className="text-muted-foreground">Estado:</span>{" "}
                  <Badge variant={deleting.active ? "default" : "secondary"} className="ml-1">
                    {deleting.active ? "Activo" : "Inactivo"}
                  </Badge>
                </div>
                {deleting.lastLogin && (
                  <p className="text-xs text-muted-foreground">
                    Último login: {new Date(deleting.lastLogin).toLocaleString()}
                  </p>
                )}
              </div>

              {isAssigned ? (
                <div className="rounded-lg bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-3 text-sm space-y-2">
                  <p className="font-medium flex items-center gap-2 text-amber-800 dark:text-amber-200">
                    <AlertTriangle className="h-4 w-4" />
                    Usuario con vehículos asignados
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Eliminá las siguientes asignaciones antes de eliminar este usuario:
                  </p>
                  <div className="space-y-1.5">
                    {asigs.map((a, i) => (
                      <div key={i} className="flex items-center justify-between text-xs bg-amber-100/50 dark:bg-amber-900/30 rounded px-2 py-1.5">
                        <span className="font-mono font-medium">{a.placa}</span>
                        {a.fecha && (
                          <span className="text-muted-foreground">
                            {new Date(a.fecha).toLocaleDateString("es-ES", {
                              day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
                            })}
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="rounded-lg bg-destructive/10 border border-destructive/20 p-3 text-sm">
                  <p className="font-medium flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4" />
                    Esta acción no se puede deshacer
                  </p>
                  <p className="text-muted-foreground text-xs mt-1">
                    El usuario será eliminado permanentemente junto con sus roles.
                  </p>
                </div>
              )}

              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setDeleting(null)} disabled={deletingLoading}>
                  Cancelar
                </Button>
                <Button variant="destructive" onClick={confirmDelete} disabled={deletingLoading || isAssigned}>
                  {deletingLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  {isAssigned ? "No se puede eliminar" : "Eliminar usuario"}
                </Button>
              </div>
            </div>
          )})()}
        </DialogContent>
      </Dialog>
    </div>
  )
}
