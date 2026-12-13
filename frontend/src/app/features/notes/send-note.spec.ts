import { TestBed } from '@angular/core/testing';
import { NotesService } from '../../core/notes.service';
import { SendNote } from './send-note';

describe('SendNote', () => {
  function create(send = vi.fn().mockResolvedValue(undefined)) {
    TestBed.configureTestingModule({ providers: [{ provide: NotesService, useValue: { send } }] });
    return { note: TestBed.createComponent(SendNote).componentInstance, send };
  }

  it('envía el texto sin espacios sobrantes y lo confirma', async () => {
    const { note, send } = create();
    note.text.set('  Me molesta la rodilla  ');
    await note.send();
    expect(send).toHaveBeenCalledWith('Me molesta la rodilla');
    expect(note.sent()).toBe(true);
    expect(note.text()).toBe('');
  });

  it('conserva el texto si el envío falla', async () => {
    const { note } = create(vi.fn().mockRejectedValue(new Error('sin red')));
    note.text.set('Hola');
    await note.send();
    expect(note.text()).toBe('Hola');
    expect(note.error()).toBeTruthy();
  });
});
