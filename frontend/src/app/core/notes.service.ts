import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthService } from './auth.service';

export interface AthleteNote {
  id: string;
  body: string;
  created_at: string;
}

@Injectable({ providedIn: 'root' })
export class NotesService {
  private readonly http = inject(HttpClient);
  private readonly auth = inject(AuthService);

  async send(body: string): Promise<void> {
    await firstValueFrom(this.http.post(`${environment.apiUrl}/notes`, { body }, { headers: await this.headers() }));
  }

  async listForAthlete(athleteId: string): Promise<AthleteNote[]> {
    return firstValueFrom(this.http.get<AthleteNote[]>(
      `${environment.apiUrl}/trainer/athletes/${encodeURIComponent(athleteId)}/notes`,
      { headers: await this.headers() }
    ));
  }

  private async headers(): Promise<HttpHeaders> {
    const token = await this.auth.getAccessToken();
    if (!token) throw new Error('Necesitas iniciar sesión.');
    return new HttpHeaders({ Authorization: `Bearer ${token}` });
  }
}
