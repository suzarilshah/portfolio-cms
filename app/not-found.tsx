import Action from '@/components/public/Action';
import Notice from '@/components/public/Notice';

export default function NotFound() {
  return (
    <Notice title="This page does not exist" message="The address is wrong, or the page has moved. The work and the contact details are on the home page.">
      <Action href="/" look="primary">
        Go to the home page
      </Action>
      <Action href="/#projects">See the work</Action>
    </Notice>
  );
}
