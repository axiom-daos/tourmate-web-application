import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideTranslateService } from '@ngx-translate/core';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { IamStore } from '../../../../iam/application/iam.store';
import { User } from '../../../../iam/domain/model/user.entity';
import { UserRole } from '../../../../iam/domain/model/value-object/user-role';
import { ProfilesStore } from '../../../application/profiles.store';
import { Profile } from '../../../domain/model/profile.entity';
import { ProfileView } from './profile-view';

describe('ProfileView', () => {
  it('shows the selected profile, linked IAM user details, and accessible controls', async () => {
    const profile = new Profile({
      id: 12,
      firstName: 'Ana',
      lastName: 'Ramos',
      email: 'ana@example.com',
      userId: 5,
    });
    const iamUser = new User({
      id: 5,
      username: 'ana.ramos',
      roles: [UserRole.GUIDE],
    });

    const fakeProfilesStore = {
      profiles: signal([profile]).asReadonly(),
      loading: signal(false).asReadonly(),
      error: signal<string | null>(null).asReadonly(),
      loadProfiles: () => of([profile]),
    };
    const fakeIamStore = {
      users: signal([iamUser]).asReadonly(),
      currentUserId: signal<number | null>(null).asReadonly(),
    };

    await TestBed.configureTestingModule({
      imports: [ProfileView],
      providers: [
        provideTranslateService(),
        provideRouter([]),
        { provide: ProfilesStore, useValue: fakeProfilesStore },
        { provide: IamStore, useValue: fakeIamStore },
      ],
    }).compileComponents();

    const fixture = TestBed.createComponent(ProfileView);
    fixture.detectChanges();
    await fixture.whenStable();

    const select = fixture.nativeElement.querySelector('#profile-select') as HTMLSelectElement;
    const label = fixture.nativeElement.querySelector('label[for="profile-select"]') as HTMLLabelElement;
    expect(label).toBeTruthy();
    expect(select.getAttribute('aria-describedby')).toBe('profile-select-help');

    select.value = String(profile.id);
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const card = fixture.nativeElement.querySelector('.profile-card') as HTMLElement | null;
    expect(card).toBeTruthy();
    expect(card?.getAttribute('aria-live')).toBe('polite');
    expect(card?.textContent).toContain('Ana Ramos');
    expect(card?.textContent).toContain('ana@example.com');
    expect(card?.textContent).toContain('#12');
    expect(card?.textContent).toContain('#5');
    expect(card?.textContent).toContain('@ana.ramos');

    const editBtn = fixture.nativeElement.querySelector('.card-actions .btn-secondary') as HTMLButtonElement | null;
    expect(editBtn).toBeTruthy();
    editBtn?.click();
    fixture.detectChanges();

    const formSection = fixture.nativeElement.querySelector('.profile-form-card') as HTMLElement | null;
    expect(formSection?.getAttribute('aria-labelledby')).toBe('profile-form-heading');
  });
});
