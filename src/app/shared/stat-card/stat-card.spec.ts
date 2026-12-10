import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LucideBuilding2 } from '@lucide/angular';
import { StatCard } from './stat-card';

describe('StatCard', () => {
  let component: StatCard;
  let fixture: ComponentFixture<StatCard>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [StatCard],
    }).compileComponents();

    fixture = TestBed.createComponent(StatCard);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('label', 'Leads');
    fixture.componentRef.setInput('value', 3);
    fixture.componentRef.setInput('icon', LucideBuilding2);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
