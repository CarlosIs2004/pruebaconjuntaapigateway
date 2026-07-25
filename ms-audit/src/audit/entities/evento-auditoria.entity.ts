import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

@Entity({name: 'evento_auditoria'})
export class EventoAuditoria {
    @PrimaryGeneratedColumn('uuid')
    id!: string;

    @Column({type: 'varchar', length: 20})
    servicio!: string;

    @Column({type: 'varchar', length: 15})
    accion!: string;

    @Column({type: 'varchar', length: 30})
    entidad!: string;

    @Column({type: 'jsonb', nullable: true})
    datos?: any;

    @Column({type: 'varchar', length: 60, nullable: true})
    username!: string;

    @Column({type: 'varchar', length: 50, nullable: true})
    rol?: string;

    @Column({type: 'varchar', length: 15, nullable: true})
    ip?: string;

    @Column({type: 'varchar', length: 50, nullable: true})
    mac?: string;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    timestamp!: Date;
}
