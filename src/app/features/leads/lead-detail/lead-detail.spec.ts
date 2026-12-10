import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { LeadDetail } from './lead-detail';

describe('LeadDetail', () => {
  let component: LeadDetail;
  let fixture: ComponentFixture<LeadDetail>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LeadDetail],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(LeadDetail);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
